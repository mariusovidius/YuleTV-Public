// The isolated video renderer sends only its own stereo quiz mix to the encoder.
class QuizPCM extends AudioWorkletProcessor{
  constructor(){
    super()
    this.data=new Int16Array(4096)
    this.index=0
  }
  process(inputs,outputs){
    const [l,r=l]=inputs[0]
    for(let i=0;i<outputs[0][0].length;i++){
      this.data[this.index++]=Math.max(-1,Math.min(1,l?.[i]||0))*32767
      this.data[this.index++]=Math.max(-1,Math.min(1,r?.[i]||0))*32767
      if(this.index===this.data.length){
        this.port.postMessage(this.data,[this.data.buffer])
        this.data=new Int16Array(4096)
        this.index=0
      }
    }
    return true
  }
}
registerProcessor('quiz-pcm',QuizPCM)
