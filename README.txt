go2rtc.exe -c go2rtc.yaml
cloudflared tunnel --url http://localhost:1984


>>>>> go2rtc.yaml >>>>
webrtc:
  listen: :8555  # WebRTC UDP port
  candidates:
    - 96.237.100.238:8555  # Get this from whatismyip.com
  ice_servers:
    - urls: [stun:stun.l.google.com:19302]

api:
  listen: :1984  # HTTP API port
  origin: "*"

streams:
  your_camera:
    - exec:ffmpeg -re -stream_loop -1 -i ./5MP_h264.mp4 -c copy -f rtsp {output}
<<<<<< end <<<<<

Notes on yaml:
1) ./5MP_h264.mp4 is a synthetic video I created at 11Mbps
2) -stream_loop -1 is needed to keep the video playing

Notes on cloudflared:
1) I used cloudflared so that my server's WHEP api could be access via the internet. 
2) when it starts, console shows this:
2025-12-05T18:54:16Z INF Requesting new quick Tunnel on trycloudflare.com...
2025-12-05T18:54:20Z INF +--------------------------------------------------------------------------------------------+
2025-12-05T18:54:20Z INF |  Your quick Tunnel has been created! Visit it at (it may take some time to be reachable):  |
2025-12-05T18:54:20Z INF |  https://colleague-old-retrieved-computer.trycloudflare.com                                |
2025-12-05T18:54:20Z INF +--------------------------------------------------------------------------------------------+

This is the whep URL:
https://colleague-old-retrieved-computer.trycloudflare.com/stream.html?src=your_camera           

I used this on https://vdo.ninja/whip#play 