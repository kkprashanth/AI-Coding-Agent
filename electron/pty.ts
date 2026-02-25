import * as pty from 'node-pty';
import * as os from 'os';

export class PTY {
    private ptyProcess: pty.IPty;

    constructor(cwd?: string) {
        const shell = os.platform() === 'win32' ? 'powershell.exe' : 'bash';

        this.ptyProcess = pty.spawn(shell, [], {
            name: 'xterm-color',
            cols: 80,
            rows: 30,
            cwd: cwd || process.cwd(),
            env: process.env as Record<string, string>
        });
    }

    public kill() {
        this.ptyProcess.kill();
    }

    public onData(callback: (data: string) => void) {
        this.ptyProcess.onData(callback);
    }

    public write(data: string) {
        this.ptyProcess.write(data);
    }

    public resize(cols: number, rows: number) {
        this.ptyProcess.resize(cols, rows);
    }
}
