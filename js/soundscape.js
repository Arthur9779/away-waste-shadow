export function createSoundscape() {
  let context, master, dry, reverb, noiseBuffer, surfaceBed, depthBed
  let enabled = true
  let below = false

  function makeNoise(seconds, decay = false, channels = 1) {
    const buffer = context.createBuffer(channels, Math.ceil(context.sampleRate * seconds), context.sampleRate)
    for (let channel = 0; channel < channels; channel++) {
      const samples = buffer.getChannelData(channel)
      for (let i = 0; i < samples.length; i++) {
        const envelope = decay ? (1-i/samples.length)**3 : 1
        samples[i] = (Math.random()*2-1)*envelope
      }
    }
    return buffer
  }

  // All six samples come from the student’s own recording set. The existing
  // synthesised cues can play while the local files are being decoded.
  const samples = new Map()
  // The synthesised sound leads. Recordings add quieter material texture.
  const edits = {
    shoe: {name:'EarthFracture', gain:.068, cutoff:480},
    plastic: {name:'MaterialMotion', gain:.046, cutoff:1050},
    bed: {name:'PersistentResidue', gain:.022, cutoff:580},
    push: {name:'CupRelease', gain:.042, cutoff:840},
    metal: {name:'MetalScatter', gain:.07, cutoff:1700, duration:.25},
    dive: {name:'ShadowReturn', gain:.057, cutoff:1150}
  }

  async function loadEdit(cue, {name}) {
    try {
      const response = await fetch(new URL('../audio/' + name + '.wav', import.meta.url))
      if (!response.ok) throw Error(response.status)
      samples.set(cue, await context.decodeAudioData(await response.arrayBuffer()))
      if (cue === 'bed') playEdit(cue, 0, 1)
    } catch (error) { console.warn('Audio unavailable', name, error) }
  }

  function playEdit(cue, pan, weight) {
    const buffer = samples.get(cue)
    if (!buffer) return
    const source = new AudioBufferSourceNode(context, {buffer, loop:cue === 'bed'})
    const edit = edits[cue]
    const filter = new BiquadFilterNode(context, {type:'lowpass', frequency:edit.cutoff, Q:.5})
    const volume = new GainNode(context, {gain:edit.gain * weight})
    const stereo = new StereoPannerNode(context, {pan})
    source.connect(filter).connect(volume).connect(stereo).connect(dry)
    source.start()
    if (edit.duration) {
      const now = context.currentTime
      volume.gain.setValueAtTime(edit.gain * weight, now + edit.duration * .5)
      volume.gain.linearRampToValueAtTime(0, now + edit.duration)
      source.stop(now + edit.duration)
    }
    source.onended = () => {
      source.disconnect()
      filter.disconnect()
      volume.disconnect()
      stereo.disconnect()
    }
  }

  function initialize() {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio || context) return
    context = new Audio()
    master = new GainNode(context, {gain:0})
    dry = new GainNode(context)
    const limiter = new DynamicsCompressorNode(context, {threshold:-14,knee:18,ratio:6,attack:.01,release:.25})
    const convolution = new ConvolverNode(context, {buffer:makeNoise(1.45,true,2)})
    reverb = new GainNode(context,{gain:.24})
    dry.connect(master).connect(limiter).connect(context.destination)
    convolution.connect(reverb).connect(master)
    // The effect buses share a short stereo room tail.
    dry.connect(convolution)
    noiseBuffer = makeNoise(4)
    for (const [cue,name] of Object.entries(edits)) loadEdit(cue,name)
    surfaceBed = ambientBed(47,165,.046)
    depthBed = ambientBed(61,390,.074)
    sync()
  }

  function ambientBed(pitch, cutoff, level) {
    const bus = new GainNode(context,{gain:0})
    bus.connect(dry)
    const air = new AudioBufferSourceNode(context,{buffer:noiseBuffer,loop:true})
    const lowpass = new BiquadFilterNode(context,{type:'lowpass',frequency:cutoff,Q:.6})
    const airLevel = new GainNode(context,{gain:level})
    air.connect(lowpass).connect(airLevel).connect(bus)
    air.start()
    for (const [ratio, gain] of [[1,.045],[1.5,.015],[2.01,.008]]) {
      const oscillator = new OscillatorNode(context,{frequency:pitch*ratio})
      const voice = new GainNode(context,{gain})
      oscillator.connect(voice).connect(bus)
      const lfo = new OscillatorNode(context,{frequency:.11+ratio*.07})
      const variation = new GainNode(context,{gain:gain*.45})
      lfo.connect(variation).connect(voice.gain)
      oscillator.start()
      lfo.start()
    }
    return bus
  }

  function sync() {
    if (!context) return
    const now = context.currentTime
    master.gain.setTargetAtTime(enabled ? .78 : 0,now,.02)
    surfaceBed.gain.setTargetAtTime(below ? 0 : .7,now,.55)
    depthBed.gain.setTargetAtTime(below ? .83 : 0,now,.55)
  }

  function wake() {
    if (!enabled) return
    initialize()
    if (context?.state !== 'running') context?.resume().catch(()=>{})
  }

  function setEnabled(value) {
    enabled = value
    if (enabled) wake()
    sync()
  }

  function setBelow(value) {
    below = value
    sync()
  }

  function shape(source, output, time, duration, amp, attack, pan) {
    const level = new GainNode(context,{gain:0})
    const stereo = new StereoPannerNode(context,{pan:Math.max(-1,Math.min(1,pan))})
    level.gain.setValueAtTime(.0001,time)
    level.gain.exponentialRampToValueAtTime(amp,time+attack)
    level.gain.exponentialRampToValueAtTime(.0001,time+duration)
    output.connect(level).connect(stereo).connect(dry)
    source.start(time)
    source.stop(time+duration)
    source.onended=()=>{source.disconnect();output.disconnect();level.disconnect();stereo.disconnect()}
  }

  function oscillator(at, duration, from, to, amp, pan=0, type='sine', attack=.012) {
    const source = new OscillatorNode(context,{type,frequency:from})
    source.frequency.setValueAtTime(from,at)
    source.frequency.exponentialRampToValueAtTime(to,at+duration)
    shape(source,source,at,duration,amp,attack,pan)
  }

  function noise(at,duration,from,to,amp,pan=0,attack=.016) {
    const source = new AudioBufferSourceNode(context,{buffer:noiseBuffer,loop:true})
    const filter = new BiquadFilterNode(context,{type:'bandpass',frequency:from,Q:.85})
    filter.frequency.setValueAtTime(from,at)
    filter.frequency.exponentialRampToValueAtTime(to,at+duration)
    source.connect(filter)
    shape(source,filter,at,duration,amp,attack,pan)
  }

  function play(cue, pan=0, weight=1, includeRecording=true) {
    if (!enabled || !context) return
    const now = context.currentTime
    if (includeRecording) playEdit(cue, pan, weight)
    switch(cue) {
      case 'plastic':
        for (let i=0;i<3;i++) noise(now+i*.035,.09,1750+i*180,680,.13*weight,pan,.007)
        oscillator(now+.08,.42,126,68,.09*weight,pan)
        break
      case 'metal':
        for (const [pitch, duration, level] of [[680,.60,.075],[1195,.43,.052],[2130,.27,.04]]) {
          oscillator(now,duration,pitch,pitch*.94,level*weight,pan,'sine',.003)
        }
        noise(now,.14,4050,1450,.26*weight,pan,.004)
        break
      case 'shoe':
        oscillator(now,.45,112,47,.22*weight,pan,'triangle',.008)
        noise(now,.38,460,160,.26*weight,pan,.014)
        noise(now+.13,.35,1100,270,.09*weight,pan,.026)
        break
      case 'overflow':
        noise(now,1.48,175,2300,.30,0,.44)
        oscillator(now,1.4,39,64,.28,0,'triangle',.26)
        for (let i=0;i<9;i++) {
          noise(now+.37+i*.079,.23,1800+i*155,700,.12,Math.sin(i*1.8)*.85,.005)
        }
        break
      case 'dive':
        noise(now,2.7,2800,135,.35,0,.2)
        oscillator(now,2.5,94,35,.27,0,'triangle',.13)
        oscillator(now+.24,2.35,145,51,.12,-.5,'sine',.30)
        break
      case 'arrival':
        oscillator(now,1.3,56,42,.24,0,'sine',.033)
        noise(now,.88,530,130,.22,0,.035)
        oscillator(now+.07,1.15,134,126,.055,.35,'sine',.05)
        break
      case 'push':
        noise(now,.27,1250,415,.24,pan,.011)
        oscillator(now,.30,175,79,.13,pan,'triangle')
        break
      case 'throw':
        noise(now,.32,620+weight*490,255,.066+weight*.09,pan,.045)
        oscillator(now,.27,111,62,.035+weight*.036,pan)
        break
      case 'shake':
        noise(now,.73,1060,280,.20,pan,.07)
        oscillator(now,.52,103,48,.11,pan,'triangle')
        break
    }
  }

  return {wake,setEnabled,setBelow,play}
}
