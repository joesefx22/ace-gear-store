ACE GEAR STORE — HERO SCROLL CINEMA MEDIA DROP-IN
==================================================

The HeroScrollCinema component works out-of-the-box using the 5 studio WebP keyframes
in `public/images/hero/act-1-padel.webp` .. `act-5-trio.webp`.

When your final AI video (`hero.mp4`) is ready, you have TWO plug-and-play options
(zero code changes required):

OPTION A (Recommended for Free Vercel + Cloudflare R2 — 60fps Canvas Scrubbing):
1. Extract 96 lightweight WebP frames from your MP4 (~2.5-3.5 MB total):
   ffmpeg -i hero.mp4 -vf "fps=10,scale=1280:-1:flags=lanczos" -c:v libwebp -quality 76 -compression_level 5 public/hero-cinema/frames/frame-%03d.webp
2. Upload the `frames/` folder to Cloudflare R2 (Free: 10GB + Unlimited Egress), OR keep locally in `public/hero-cinema/frames/`.
3. Set in `.env`:
   NEXT_PUBLIC_HERO_FRAMES_BASE_URL=/hero-cinema/frames
   NEXT_PUBLIC_HERO_FRAMES_COUNT=96
   (On production, set NEXT_PUBLIC_HERO_FRAMES_BASE_URL=https://pub-xxxx.r2.dev/hero-frames)

OPTION B (Direct MP4 Scroll-Scrubbing):
1. Encode a fast-seek MP4 with frequent keyframes (keyint=12 so scrubbing is instant):
   ffmpeg -i hero.mp4 -vf "scale=1280:-2" -c:v libx264 -crf 24 -g 12 -keyint_min 12 -an -movflags +faststart public/hero-cinema/hero.mp4
2. Set in `.env`:
   NEXT_PUBLIC_HERO_VIDEO_URL=/hero-cinema/hero.mp4
