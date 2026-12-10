import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

function parseArgs(argv) {
  const opts = {
    version: '',
    outDir: '',
    url: 'http://127.0.0.1:5173/',
    display: ':97',
    port: 9223,
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    const next = argv[i + 1]
    if (arg === '--version' && next) {
      opts.version = next
      i++
    } else if (arg === '--out-dir' && next) {
      opts.outDir = next
      i++
    } else if (arg === '--url' && next) {
      opts.url = next
      i++
    } else if (arg === '--display' && next) {
      opts.display = next
      i++
    } else if (arg === '--port' && next) {
      opts.port = Number(next)
      i++
    }
  }
  if (!opts.version || !opts.outDir) {
    throw new Error(
      'Usage: node record-demo.mjs --version vX.Y.Z --out-dir /path/outside/repo [--url http://127.0.0.1:5173/] [--display :97] [--port 9223]',
    )
  }
  return opts
}

function findGitRoot(startDir) {
  let dir = resolve(startDir)
  while (true) {
    if (existsSync(join(dir, '.git'))) return dir
    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms))

function execCmd(cmd, args) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (d) => {
      stdout += d.toString()
    })
    child.stderr.on('data', (d) => {
      stderr += d.toString()
    })
    child.on('exit', (code) => {
      if (code === 0) resolvePromise({ stdout, stderr })
      else reject(new Error(`${cmd} exited ${code}:\n${stderr.slice(-1500)}`))
    })
  })
}

async function waitForTargetWs(port) {
  const endpoint = `http://127.0.0.1:${port}/json/list`
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(endpoint)
      if (res.ok) {
        const list = await res.json()
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)
        if (page) return page.webSocketDebuggerUrl
      }
    } catch {
      // Chrome DevTools endpoint still initializing
    }
    await sleep(250)
  }
  throw new Error(`Timed out waiting for Chrome DevTools target on port ${port}`)
}

function createCdpClient(wsUrl) {
  return new Promise((resolvePromise, reject) => {
    const ws = new WebSocket(wsUrl)
    let nextId = 1
    const pending = new Map()
    const listeners = new Map()

    ws.addEventListener('open', () => {
      resolvePromise({
        send(method, params = {}) {
          const id = nextId++
          return new Promise((res, rej) => {
            pending.set(id, { res, rej })
            ws.send(JSON.stringify({ id, method, params }))
          })
        },
        on(eventName, cb) {
          const arr = listeners.get(eventName) ?? []
          arr.push(cb)
          listeners.set(eventName, arr)
        },
        close() {
          ws.close()
        },
      })
    })

    ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(String(evt.data))
      if (msg.id) {
        const p = pending.get(msg.id)
        if (p) {
          pending.delete(msg.id)
          if (msg.error) p.rej(new Error(`${msg.error.code}: ${msg.error.message}`))
          else p.res(msg.result)
        }
      } else if (msg.method) {
        const arr = listeners.get(msg.method)
        if (arr) {
          for (const cb of arr) cb(msg.params)
        }
      }
    })

    ws.addEventListener('error', (err) => reject(err))
  })
}

async function run() {
  const { version, outDir, url, display, port } = parseArgs(process.argv.slice(2))
  const resolvedOut = resolve(outDir)
  const repoRoot = findGitRoot(process.cwd())
  if (repoRoot && (resolvedOut === repoRoot || resolvedOut.startsWith(`${repoRoot}/`))) {
    throw new Error(`--out-dir must be outside the git repository (${repoRoot}): ${resolvedOut}`)
  }

  const displayNum = display.replace(/^:/, '').split('.')[0]
  if (displayNum === '99') {
    throw new Error('Display :99 is reserved by the system desktop; use another display (e.g. :97)')
  }

  const verifyDir = join(resolvedOut, 'verify_frames')
  const chromeProfile = `/tmp/chrome-demo-rec-${displayNum}`
  const mp4Path = join(resolvedOut, `ngoalong-web3d-${version}-demo.mp4`)
  const gifPath = join(resolvedOut, `ngoalong-web3d-${version}-preview.gif`)
  const rawCapturePath = join(resolvedOut, 'raw-capture.mp4')

  rmSync(verifyDir, { recursive: true, force: true })
  rmSync(chromeProfile, { recursive: true, force: true })
  rmSync(`/tmp/.X${displayNum}-lock`, { force: true })
  rmSync(`/tmp/.X11-unix/X${displayNum}`, { force: true })
  mkdirSync(verifyDir, { recursive: true })

  // Pre-seed profile to suppress built-in Chrome Translate bar over top-right HUD
  const defaultProfileDir = join(chromeProfile, 'Default')
  mkdirSync(defaultProfileDir, { recursive: true })
  writeFileSync(
    join(defaultProfileDir, 'Preferences'),
    JSON.stringify({
      translate: { enabled: false },
      translate_blocked_languages: ['vi', 'en'],
      intl: { accept_languages: 'vi,en-US,en' },
    }),
  )

  console.log(`[DEMO] Starting Xvfb ${display} at 1280x720x24...`)
  const xvfb = spawn(
    'Xvfb',
    [
      display,
      '-screen',
      '0',
      '1280x720x24',
      '-ac',
      '+extension',
      'GLX',
      '+render',
      '-nolisten',
      'tcp',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  )
  let xvfbErr = ''
  xvfb.stderr.on('data', (d) => {
    xvfbErr += d.toString().slice(0, 400)
  })
  await sleep(800)

  const displayEnv = { ...process.env, DISPLAY: display }
  const chromeArgs = [
    '--kiosk',
    `--app=${url}`,
    '--window-size=1280,720',
    '--window-position=0,0',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-infobars',
    '--lang=vi',
    '--disable-features=Translate,TranslateSubFrames,LanguageDetection',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--autoplay-policy=no-user-gesture-required',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${chromeProfile}`,
  ]

  console.log(`[DEMO] Launching Google Chrome on DISPLAY=${display}...`)
  const chrome = spawn('/usr/bin/google-chrome', chromeArgs, {
    env: displayEnv,
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  let chromeErr = ''
  chrome.stderr.on('data', (d) => {
    chromeErr += d.toString().slice(0, 400)
  })

  let client
  let ffmpegProc

  try {
    const wsUrl = await waitForTargetWs(port)
    client = await createCdpClient(wsUrl)
    await client.send('Page.enable')
    await client.send('Runtime.enable')

    const consoleErrors = []
    client.on('Runtime.exceptionThrown', (params) => {
      consoleErrors.push(params.exceptionDetails?.text ?? 'Uncaught exception')
    })
    client.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const msg = (params.args ?? []).map((a) => a.value ?? a.description ?? '').join(' ')
        consoleErrors.push(msg)
      }
    })

    const evalJs = async (expression) => {
      const res = await client.send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
      })
      if (res.exceptionDetails) {
        throw new Error(`Eval failed: ${res.exceptionDetails.text}`)
      }
      return res.result?.value
    }

    const clickSelector = async (selector) =>
      evalJs(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el || el.disabled) return false;
        el.click();
        return true;
      })()`)

    const waitPaint = (frames = 2) =>
      evalJs(`new Promise((resolve) => {
        let left = ${frames};
        const tick = () => {
          if (--left <= 0) resolve(true);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      })`)

    await sleep(2200)
    console.log('[DEMO] Resetting save & reloading cleanly at Year 184 Spring...')
    await evalJs('localStorage.clear()')
    await client.send('Page.reload', { ignoreCache: true })

    let readyInfo = null
    for (let i = 0; i < 40; i++) {
      await sleep(300)
      readyInfo = await evalJs(`(() => {
        const c = document.querySelector('canvas');
        const bodyLen = (document.body?.innerText || '').trim().length;
        return {
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          canvasWidth: c ? c.clientWidth : 0,
          canvasHeight: c ? c.clientHeight : 0,
          bodyLen,
          title: document.title,
        };
      })()`)
      if (readyInfo && readyInfo.canvasWidth >= 1000 && readyInfo.canvasHeight >= 600) {
        break
      }
    }
    await sleep(1200)
    await waitPaint(6)
    await sleep(1800)
    console.log('[DEMO] Scene ready:', JSON.stringify(readyInfo))
    if (!readyInfo || readyInfo.canvasWidth < 1000 || readyInfo.canvasHeight < 600) {
      throw new Error(`Unexpected window/canvas dimensions: ${JSON.stringify(readyInfo)}`)
    }

    console.log('[DEMO] Starting ffmpeg x11grab capture (1280x720 @ 15fps zero-latency CFR)...')
    ffmpegProc = spawn(
      'ffmpeg',
      [
        '-y',
        '-stats_period',
        '0.1',
        '-fflags',
        'nobuffer',
        '-use_wallclock_as_timestamps',
        '1',
        '-f',
        'x11grab',
        '-draw_mouse',
        '0',
        '-video_size',
        '1280x720',
        '-framerate',
        '15',
        '-i',
        `${display}.0`,
        '-vf',
        'setpts=PTS-STARTPTS,fps=15',
        '-c:v',
        'libx264',
        '-preset',
        'ultrafast',
        '-tune',
        'zerolatency',
        '-crf',
        '17',
        '-pix_fmt',
        'yuv420p',
        rawCapturePath,
      ],
      {
        env: displayEnv,
        stdio: ['pipe', 'ignore', 'pipe'],
      },
    )

    let ffmpegErr = ''
    let encodedSec = 0
    let lastEncodedAtMs = Date.now()
    ffmpegProc.stderr.on('data', (d) => {
      const chunk = d.toString()
      ffmpegErr += chunk
      if (ffmpegErr.length > 4000) ffmpegErr = ffmpegErr.slice(-3000)
      for (const match of chunk.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)) {
        encodedSec = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])
        lastEncodedAtMs = Date.now()
      }
    })

    const ffmpegExitPromise = new Promise((resolvePromise, reject) => {
      ffmpegProc.on('exit', (code) => {
        if (code === 0 || code === 255) resolvePromise()
        else reject(new Error(`ffmpeg x11grab exited ${code}:\n${ffmpegErr.slice(-1500)}`))
      })
    })

    for (let i = 0; i < 40 && encodedSec <= 0; i++) {
      await sleep(100)
    }
    const nowSec = () =>
      Number((encodedSec + Math.min(0.35, (Date.now() - lastEncodedAtMs) / 1000)).toFixed(2))

    const markers = {
      citadelStartSec: nowSec(),
      seasonSummerSec: 0,
      seasonAutumnSec: 0,
      upgradeBurstSec: 0,
      settingsOpenSec: 0,
      formationOpenSec: 0,
      battleStartSec: 0,
      cutscenes: [],
      victorySec: 0,
      battleLogOpenSec: 0,
    }

    // ACT 1: 4-Season Living 3D Citadel
    console.log('[DEMO] Act 1: 4-Season Living 3D Citadel...')
    await clickSelector('#toggle-autorotate-btn')
    await waitPaint(2)
    await sleep(1200)

    await clickSelector('#advance-season-btn')
    await waitPaint(2)
    markers.seasonSummerSec = nowSec()
    await sleep(1200)

    await clickSelector('#advance-season-btn')
    await waitPaint(2)
    markers.seasonAutumnSec = nowSec()
    await sleep(1300)

    await clickSelector('#advance-season-btn')
    await waitPaint(2)
    await sleep(1200)

    await clickSelector('#toggle-autorotate-btn')
    await waitPaint(1)

    // ACT 2: Focus camera glide + Upgrade Burst + Settings
    console.log('[DEMO] Act 2: Building focus glide, upgrade burst & settings...')
    await clickSelector('#dock-main-hall')
    await waitPaint(2)
    await sleep(700)

    const upgraded = await clickSelector('#upgrade-building-btn')
    console.log('[DEMO] Upgraded Main Keep:', upgraded)
    await waitPaint(1)

    await clickSelector('dialog[open] button[data-dialog-close="true"]')
    await waitPaint(2)
    markers.upgradeBurstSec = nowSec()
    await sleep(1600)

    await clickSelector('#reset-camera-btn')
    await waitPaint(1)

    await clickSelector('#open-settings-btn')
    await waitPaint(2)
    markers.settingsOpenSec = nowSec()
    await sleep(1300)

    await clickSelector('#settings-close-btn')
    await waitPaint(1)

    // ACT 3: 3x3 Formation & Campaign Launch
    console.log('[DEMO] Act 3: Formation & Campaign Stage 1 launch...')
    await clickSelector('#open-formation-btn')
    await waitPaint(2)
    markers.formationOpenSec = nowSec()
    await sleep(1100)

    await clickSelector('dialog[open] button[data-dialog-close="true"]')
    await waitPaint(1)

    await clickSelector('#open-campaign-btn')
    await waitPaint(2)
    await sleep(900)

    const attacked = await clickSelector('#attack-stage-kd-1')
    await waitPaint(2)
    console.log('[DEMO] Launched Stage kd-1:', attacked)
    markers.battleStartSec = nowSec()

    // ACT 4: Live Battle through 2 cut-scenes at 1x, then 2x to Victory
    console.log('[DEMO] Act 4: Waiting for rotating Hero Skill Cut-scenes & Victory...')
    let wasInCutscene = false
    let spedUp = false
    let won = false
    const battleWaitStart = Date.now()

    const expandBattleLog = async () => {
      await sleep(1000)
      const clicked = await clickSelector('#battle-log-toggle-btn')
      await waitPaint(3)
      let state = await evalJs(`(() => {
        const btn = document.querySelector('#battle-log-toggle-btn');
        const drawer = document.querySelector('#battle-log-drawer');
        return {
          expanded: btn ? btn.getAttribute('aria-expanded') : null,
          drawerHeight: drawer ? Math.round(drawer.getBoundingClientRect().height) : 0,
        };
      })()`)
      if (state?.expanded !== 'true') {
        await clickSelector('#battle-log-toggle-btn')
        await waitPaint(3)
        state = await evalJs(`(() => {
          const btn = document.querySelector('#battle-log-toggle-btn');
          const drawer = document.querySelector('#battle-log-drawer');
          return {
            expanded: btn ? btn.getAttribute('aria-expanded') : null,
            drawerHeight: drawer ? Math.round(drawer.getBoundingClientRect().height) : 0,
          };
        })()`)
      }
      markers.battleLogOpenSec = nowSec()
      console.log(
        `[DEMO] Expanded battle log drawer: clicked=${clicked} state=${JSON.stringify(state)} videoSec=${markers.battleLogOpenSec}s`,
      )
      await sleep(2200)
    }

    while (Date.now() - battleWaitStart < 45000) {
      const status = await evalJs(`(() => {
        const cut = document.querySelector('.cutscene-root');
        const report = document.querySelector('.battle-report-overlay');
        return {
          inCutscene: Boolean(cut),
          cutsceneClass: cut ? cut.className : '',
          cutsceneText: cut ? (cut.textContent || '').trim().slice(0, 80) : '',
          victory: Boolean(report),
        };
      })()`)

      if (status.inCutscene && !wasInCutscene) {
        await waitPaint(1)
        const sec = nowSec()
        markers.cutscenes.push({
          sec,
          className: status.cutsceneClass,
          text: status.cutsceneText,
        })
        console.log(`[DEMO] Cut-scene triggered at wallSec=${sec}s: ${status.cutsceneText}`)
      }
      if (!status.inCutscene && wasInCutscene && markers.cutscenes.length >= 2 && !spedUp) {
        await clickSelector('#battle-speed-btn')
        spedUp = true
        console.log('[DEMO] Switched to 2x battle speed after 2nd cut-scene')
      }
      wasInCutscene = status.inCutscene

      if (status.victory) {
        await waitPaint(3)
        markers.victorySec = nowSec()
        console.log(`[DEMO] Battle Victory painted at wallSec=${markers.victorySec}s`)
        won = true
        await expandBattleLog()
        break
      }
      await sleep(120)
    }

    if (!won) {
      console.log('[DEMO] Clicking Skip to show Victory report...')
      await clickSelector('#battle-skip-btn')
      await waitPaint(3)
      markers.victorySec = nowSec()
      await expandBattleLog()
    }

    const targetFlushSec = Math.max(
      markers.victorySec + 3.2,
      (markers.battleLogOpenSec || markers.victorySec) + 2.2,
    )
    console.log(`[DEMO] Flushing capture until encodedSec >= ${targetFlushSec.toFixed(2)}s...`)
    const flushStart = Date.now()
    while (encodedSec < targetFlushSec && Date.now() - flushStart < 15000) {
      await sleep(150)
    }

    ffmpegProc.stdin.write('q\n')
    ffmpegProc.stdin.end()

    const timeoutToken = Symbol('timeout')
    const stopRes = await Promise.race([
      ffmpegExitPromise.then(() => 'exited'),
      sleep(8000).then(() => timeoutToken),
    ])
    if (stopRes === timeoutToken) {
      ffmpegProc.kill('SIGINT')
      await ffmpegExitPromise
    }
    ffmpegProc = null

    const { stdout: rawProbeOut } = await execCmd('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'json',
      rawCapturePath,
    ])
    const rawDuration = Number(JSON.parse(rawProbeOut).format?.duration ?? encodedSec)

    const citadelHighlightStart = Math.max(0.2, markers.seasonAutumnSec + 0.1)
    const firstCutsceneSec = markers.cutscenes[0]?.sec ?? Math.max(10, markers.battleStartSec + 4.0)
    const secondCutsceneSec = markers.cutscenes[1]?.sec ?? firstCutsceneSec
    const gifCutsceneStart = Math.max(0, Math.min(rawDuration - 3.5, secondCutsceneSec - 0.2))

    console.log(
      `[DEMO] Generating 5.6s highlight GIF (citadel@${citadelHighlightStart}s + cutscene@${gifCutsceneStart}s)...`,
    )
    const filterComplex = [
      `[0:v]trim=start=${citadelHighlightStart.toFixed(2)}:duration=2.2,setpts=PTS-STARTPTS[c0]`,
      `[0:v]trim=start=${gifCutsceneStart.toFixed(2)}:duration=3.4,setpts=PTS-STARTPTS[c1]`,
      '[c0][c1]concat=n=2:v=1:a=0,fps=12,scale=720:-1:flags=lanczos,split[s0][s1]',
      '[s0]palettegen=max_colors=192:stats_mode=diff[p]',
      '[s1][p]paletteuse=dither=bayer:bayer_scale=4',
    ].join(';')

    await execCmd('ffmpeg', [
      '-y',
      '-i',
      rawCapturePath,
      '-filter_complex',
      filterComplex,
      '-loop',
      '0',
      gifPath,
    ])

    const sampleTimes = [
      ['sample_1_citadel.png', Math.min(rawDuration - 0.5, markers.seasonAutumnSec + 0.4)],
      ['sample_2_upgrade.png', Math.min(rawDuration - 0.5, markers.upgradeBurstSec + 0.35)],
      ['sample_3_settings.png', Math.min(rawDuration - 0.5, markers.settingsOpenSec + 0.45)],
      ['sample_4_cutscene1.png', Math.min(rawDuration - 0.5, firstCutsceneSec + 0.35)],
      ['sample_5_cutscene2.png', Math.min(rawDuration - 0.5, secondCutsceneSec + 0.35)],
      [
        'sample_6_victory.png',
        Math.min(rawDuration - 0.4, (markers.battleLogOpenSec || markers.victorySec) + 0.9),
      ],
    ]
    for (const [name, sec] of sampleTimes) {
      await execCmd('ffmpeg', [
        '-y',
        '-ss',
        sec.toFixed(2),
        '-i',
        rawCapturePath,
        '-frames:v',
        '1',
        join(verifyDir, name),
      ])
    }

    console.log('[DEMO] Time-compressing capture to crisp 30fps H.264 MP4...')
    await execCmd('ffmpeg', [
      '-y',
      '-i',
      rawCapturePath,
      '-vf',
      'setpts=0.5*PTS,tpad=stop_mode=clone:stop_duration=1.5',
      '-r',
      '30',
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      mp4Path,
    ])
    rmSync(rawCapturePath, { force: true })

    await execCmd('ffmpeg', [
      '-y',
      '-sseof',
      '-1.0',
      '-i',
      mp4Path,
      '-frames:v',
      '1',
      join(verifyDir, 'final_30fps_victory.png'),
    ])
    await execCmd('ffmpeg', [
      '-y',
      '-i',
      mp4Path,
      '-vf',
      "fps=1/2,scale=320:-1,drawtext=text='%{pts\\:hms}':x=8:y=8:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=5x6",
      '-frames:v',
      '1',
      join(verifyDir, 'contact_sheet.png'),
    ])
    for (const [name, sec] of [
      ['gif_sample_1.png', '1.0'],
      ['gif_sample_2.png', '3.5'],
    ]) {
      await execCmd('ffmpeg', [
        '-y',
        '-ss',
        sec,
        '-i',
        gifPath,
        '-frames:v',
        '1',
        join(verifyDir, name),
      ])
    }

    const { stdout: probeOut } = await execCmd('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration,size:stream=width,height,codec_name,avg_frame_rate',
      '-of',
      'json',
      mp4Path,
    ])
    const ffprobe = JSON.parse(probeOut)

    const metadata = {
      version,
      markers,
      rawDurationSec: Number(rawDuration.toFixed(2)),
      videoDurationSec: Number(ffprobe.format?.duration ?? 0),
      consoleErrors,
      ffprobe,
      mp4Path,
      gifPath,
      mp4Bytes: statSync(mp4Path).size,
      gifBytes: existsSync(gifPath) ? statSync(gifPath).size : 0,
      sampleFrames: sampleTimes.map(([name, sec]) => ({
        name,
        sec: Number(sec.toFixed(2)),
        path: join(verifyDir, name),
      })),
    }
    writeFileSync(join(resolvedOut, 'demo-meta.json'), JSON.stringify(metadata, null, 2))
    console.log('[DEMO] Complete! Metadata written:', JSON.stringify(metadata, null, 2))
  } finally {
    if (ffmpegProc && !ffmpegProc.killed) ffmpegProc.kill('SIGTERM')
    if (client) client.close()
    chrome.kill('SIGTERM')
    xvfb.kill('SIGTERM')
    if (chromeErr.trim()) console.log('[DEMO] Chrome stderr snippet:', chromeErr.slice(0, 240))
    if (xvfbErr.trim()) console.log('[DEMO] Xvfb stderr snippet:', xvfbErr.slice(0, 240))
  }
}

run().catch((err) => {
  console.error('[DEMO] ERROR:', err)
  process.exitCode = 1
})
