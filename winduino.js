// Winduino minimal 1‑GPIO Scratch3 extension using Web Serial
class Winduino {
    constructor(runtime) {
        this.runtime = runtime;
        this.port = null;
        this.reader = null;
        this.writer = null;
        this.textDecoder = new TextDecoder();
        this.textEncoder = new TextEncoder();
        this.recvBuffer = "";
        this.defaultPin = 13;
        this._lastRead = null;
    }

    getInfo() {
        return {
            id: 'winduino',
            name: 'Winduino',
            blocks: [
                { opcode:'connect', blockType:Scratch.BlockType.COMMAND, text:'connect to Arduino' },
                { opcode:'setPinMode', blockType:Scratch.BlockType.COMMAND,
                  text:'set pin [PIN] mode [MODE]', arguments:{ PIN:{type:Scratch.ArgumentType.NUMBER,defaultValue:this.defaultPin}, MODE:{type:Scratch.ArgumentType.STRING,menu:'modes',defaultValue:'OUT'} } },
                { opcode:'digitalWrite', blockType:Scratch.BlockType.COMMAND,
                  text:'digital write [VALUE]', arguments:{ VALUE:{type:Scratch.ArgumentType.STRING,menu:'binary',defaultValue:'1'} } },
                { opcode:'digitalRead', blockType:Scratch.BlockType.REPORTER, text:'digital read' }
            ],
            menus:{ modes:['IN','OUT'], binary:['0','1'] }
        };
    }

    async _ensurePort() {
        if(this.port) return;
        if(!('serial' in navigator)) throw new Error('Web Serial unsupported');
        this.port = await navigator.serial.requestPort();
        await this.port.open({baudRate:115200});
        this.writer = this.port.writable.getWriter();
        this.reader = this.port.readable.getReader();
        this._readLoop();
    }

    async _readLoop(){
        try{
            while(true){
                const {value,done} = await this.reader.read();
                if(done) break;
                if(value){
                    const chunk=this.textDecoder.decode(value);
                    this.recvBuffer+=chunk;
                    let idx;
                    while((idx=this.recvBuffer.indexOf('\n'))>=0){
                        const line=this.recvBuffer.slice(0,idx).trim();
                        this.recvBuffer=this.recvBuffer.slice(idx+1);
                        this._lastRead=line;
                        // console.log('ARD>',line);
                    }
                }
            }
        }catch(e){ /* silent */ }
    }

    async _writeLine(s){ await this.writer.write(this.textEncoder.encode(s+'\n')); }

    async connect(){ await this._ensurePort(); }

    async setPinMode(args){
        await this._ensurePort();
        const pin=Math.round(Number(args.PIN||this.defaultPin));
        const mode=(args.MODE||'OUT');
        await this._writeLine(`SET:${pin}:${mode}`);
    }

    async digitalWrite(args){
        await this._ensurePort();
        const val=(args.VALUE||'1');
        await this._writeLine(`WRITE:${this.defaultPin}:${val}`);
    }

    async digitalRead(){
        await this._ensurePort();
        await this._writeLine(`READ:${this.defaultPin}`);
        const m=await this._wait(/READ:13:(\d)/,300);
        return m?Number(m[1]):0;
    }

    _wait(rx,ms){
        return new Promise(r=>{const t=Date.now();const f=()=>{
            if(this._lastRead){const m=this._lastRead.match(rx);if(m) return r(m);} 
            if(Date.now()-t>ms) return r(null);
            setTimeout(f,25);
        };f();});
    }
}

if(typeof Scratch!=='undefined') Scratch.extensions.register(new Winduino());
