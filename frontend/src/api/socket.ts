import { io, Socket } from 'socket.io-client';
import { getAccessToken } from '../api/api';


class SocketManager {
    private socket: Socket | null = null;


    connect(): void {
        if (this.socket) {
            if (!this.socket.connected) this.socket.connect();
            return;
        }

        this.socket = io('/', {
            path: '/sockets',
            withCredentials: true,
            transports: ['websocket', 'polling'],
            // Dynamic auth callback ensures reconnects always use the latest access token.
            auth: (cb) => cb({ token: getAccessToken() ?? '' }),
        });

        this.socket.on('connect', () => console.log('Socket connectd'));
        this.socket.on('disconnect', (reason) => console.log('Socket disconnected:', reason));
        this.socket.on('connect_error', (err) => console.error('Socket error:', err.message));
    }


    disconnect(): void {
        this.socket?.disconnect();
        this.socket = null;
    }


    emit(event: string, payload: any): void {
        this.socket?.emit(event, payload);
    }


    on(event: string, callback: (data: any) => void): void {
        this.socket?.on(event, callback);
    }


    off(event: string, callback?: (data: any) => void): void {
        this.socket?.off(event, callback);
    }

    getSocket(): Socket | null {
        return this.socket;
    }

    isConnected(): boolean {
        return this.socket?.connected ?? false;
    }
}


export const socketManager = new SocketManager();

