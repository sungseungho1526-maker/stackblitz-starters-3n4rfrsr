const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

let players = {};

io.on('connection', (socket) => {
    console.log(`플레이어 접속: ${socket.id}`);

    players[socket.id] = { x: 240, y: 400, selectedShip: 0, room: 'default' };

    // 🔑 방 입장 처리 (최대 6명 제한)
    socket.on('joinRoom', (roomCode) => {
        // 해당 방에 현재 접속 중인 인원 수 계산
        let roomClients = io.sockets.adapter.rooms.get(roomCode);
        let currentCount = roomClients ? roomClients.size : 0;

        if (currentCount >= 6) {
            // 인원이 6명 이상이면 입장 거부 이벤트 전송
            socket.emit('roomFull');
            return;
        }

        socket.leave(players[socket.id].room);
        socket.join(roomCode);
        players[socket.id].room = roomCode;
        console.log(`플레이어 ${socket.id} 가 방 [${roomCode}] 에 입장했습니다. (현재 인원: ${currentCount + 1}/6)`);
    });

    // 🌐 같은 방 유저들에게만 위치 동기화 (최대 6인)
    socket.on('playerMovement', (data) => {
        if (players[socket.id]) {
            players[socket.id].x = data.x;
            players[socket.id].y = data.y;
            players[socket.id].selectedShip = data.selectedShip;
            socket.to(data.room).emit('playerMoved', { id: socket.id, x: data.x, y: data.y, selectedShip: data.selectedShip });
        }
    });

    // 💬 실시간 채팅 브로드캐스트 (같은 방 내부)
    socket.on('chatMessage', (data) => {
        io.to(data.room).emit('chatMessage', { id: data.id, message: data.message });
    });

    socket.on('disconnect', () => {
        delete players[socket.id];
        io.emit('disconnectPlayer', socket.id);
        console.log(`플레이어 퇴장: ${socket.id}`);
    });
});

server.listen(3000, () => { console.log("서버가 3000번 포트에서 실행 중입니다."); });
