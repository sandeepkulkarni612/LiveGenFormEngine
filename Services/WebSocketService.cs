using System.Net.WebSockets;
using System.Text;
using System.Text.Json;

namespace LiveGenFormEngineServer.Services
{
    /// <summary>
    /// Per-connection record — tracks socket + authenticated user e-mail.
    /// </summary>
    public sealed record SocketEntry(WebSocket Socket, string? UserEmail);

    public class WebSocketService
    {
        private readonly Dictionary<string, SocketEntry> _sockets = new();
        private readonly Dictionary<string, HashSet<string>> _rooms = new(StringComparer.OrdinalIgnoreCase);
        private readonly object _lock = new();

        public string AddSocket(WebSocket socket, string? userEmail = null)
        {
            var id = Guid.NewGuid().ToString();
            lock (_lock)
            {
                _sockets[id] = new SocketEntry(socket, userEmail);
            }
            return id;
        }

        public void RemoveSocket(string id)
        {
            lock (_lock)
            {
                if (_sockets.TryGetValue(id, out var entry))
                {
                    try { entry.Socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "Closed", CancellationToken.None).Wait(); } catch { }
                    _sockets.Remove(id);

                    foreach (var room in _rooms.Values)
                    {
                        room.Remove(id);
                    }
                }
            }
        }

        public string AddSocketToRoom(WebSocket socket, string roomId, string? userEmail = null)
        {
            var id = AddSocket(socket, userEmail);
            lock (_lock)
            {
                if (!_rooms.ContainsKey(roomId))
                {
                    _rooms[roomId] = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                }
                _rooms[roomId].Add(id);
            }
            return id;
        }

        public async Task HandleAsync(string connectionId, WebSocket socket)
        {
            var buffer = new byte[4 * 1024];
            try
            {
                var result = await socket.ReceiveAsync(new ArraySegment<byte>(buffer), CancellationToken.None);
                while (!result.CloseStatus.HasValue)
                {
                    if (result.MessageType == WebSocketMessageType.Text)
                    {
                        var message = Encoding.UTF8.GetString(buffer, 0, result.Count);

                        // Echo back to the sender
                        lock (_lock)
                        {
                            if (_sockets.TryGetValue(connectionId, out var entry))
                                _ = SendAsync(entry.Socket, $"Echo: {message}");
                        }

                        // Broadcast to all others
                        await BroadcastExceptAsync(connectionId, $"From {connectionId}: {message}");
                    }

                    result = await socket.ReceiveAsync(new ArraySegment<byte>(buffer), CancellationToken.None);
                }
                await socket.CloseAsync(result.CloseStatus.Value, result.CloseStatusDescription, CancellationToken.None);
            }
            finally
            {
                RemoveSocket(connectionId);
            }
        }

        public async Task SendAsync(WebSocket socket, string message)
        {
            if (socket.State == WebSocketState.Open)
            {
                var bytes = Encoding.UTF8.GetBytes(message);
                await socket.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, CancellationToken.None);
            }
        }

        public async Task SendJsonToSocketAsync(WebSocket socket, object payload)
        {
            var json = JsonSerializer.Serialize(payload);
            await SendAsync(socket, json);
        }

        /// <summary>
        /// Sends a JSON payload to every open socket belonging to <paramref name="userEmail"/>.
        /// </summary>
        public async Task SendToUserAsync(string userEmail, object payload)
        {
            var json = JsonSerializer.Serialize(payload);
            var bytes = Encoding.UTF8.GetBytes(json);
            List<Task> tasks = new();
            lock (_lock)
            {
                foreach (var entry in _sockets.Values)
                {
                    if (string.Equals(entry.UserEmail, userEmail, StringComparison.OrdinalIgnoreCase)
                        && entry.Socket.State == WebSocketState.Open)
                    {
                        tasks.Add(entry.Socket.SendAsync(
                            new ArraySegment<byte>(bytes),
                            WebSocketMessageType.Text, true, CancellationToken.None));
                    }
                }
            }
            await Task.WhenAll(tasks);
        }

        public async Task BroadcastAsync(string message)
        {
            var bytes = Encoding.UTF8.GetBytes(message);
            List<Task> tasks = new();
            lock (_lock)
            {
                foreach (var entry in _sockets.Values)
                {
                    if (entry.Socket.State == WebSocketState.Open)
                        tasks.Add(entry.Socket.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, CancellationToken.None));
                }
            }
            await Task.WhenAll(tasks);
        }

        public async Task BroadcastExceptAsync(string excludedId, string message)
        {
            var bytes = Encoding.UTF8.GetBytes(message);
            List<Task> tasks = new();
            lock (_lock)
            {
                foreach (var kv in _sockets)
                {
                    if (kv.Key == excludedId) continue;
                    if (kv.Value.Socket.State == WebSocketState.Open)
                        tasks.Add(kv.Value.Socket.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, CancellationToken.None));
                }
            }
            await Task.WhenAll(tasks);
        }

        public async Task BroadcastToRoomExceptAsync(string roomId, string excludedId, object payload)
        {
            var json = JsonSerializer.Serialize(payload);
            var bytes = Encoding.UTF8.GetBytes(json);
            List<Task> tasks = new();

            lock (_lock)
            {
                if (!_rooms.TryGetValue(roomId, out var roomConnections))
                    return;

                foreach (var connectionId in roomConnections)
                {
                    if (connectionId == excludedId)
                        continue;

                    if (_sockets.TryGetValue(connectionId, out var entry) && entry.Socket.State == WebSocketState.Open)
                    {
                        tasks.Add(entry.Socket.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, CancellationToken.None));
                    }
                }
            }

            await Task.WhenAll(tasks);
        }

        public async Task HandleRoomRelayAsync(string connectionId, string roomId, WebSocket socket, string eventType = "room_sync")
        {
            var buffer = new byte[8 * 1024];
            try
            {
                var result = await socket.ReceiveAsync(new ArraySegment<byte>(buffer), CancellationToken.None);
                while (!result.CloseStatus.HasValue)
                {
                    if (result.MessageType == WebSocketMessageType.Text)
                    {
                        var message = Encoding.UTF8.GetString(buffer, 0, result.Count);
                        await BroadcastToRoomExceptAsync(roomId, connectionId, new
                        {
                            type = eventType,
                            roomId,
                            payload = message,
                            timestamp = DateTime.UtcNow
                        });
                    }

                    result = await socket.ReceiveAsync(new ArraySegment<byte>(buffer), CancellationToken.None);
                }

                await socket.CloseAsync(result.CloseStatus.Value, result.CloseStatusDescription, CancellationToken.None);
            }
            finally
            {
                RemoveSocket(connectionId);
            }
        }
    }
}
