#!/usr/bin/env python3

import cv2
import numpy as np

import argparse
import os

import subprocess
import json


def get_encoded_filename(filename):
    return filename.replace('.mp4', '_h264.mp4')
    
# crf range is 0-51, with 0 being lossless. ffmpeg default is 23
def apply_h264_encoding(input_path, quality_factor=23):
    """
    Apply H.264 encoding with baseline profile and ultrafast preset using ffmpeg.
    """
    # Check if ffmpeg is available
    if not check_ffmpeg():
        print("Warning: ffmpeg not found. Using OpenCV's default encoding.")
        return
    
    output_path = get_encoded_filename(input_path)
    
    # Construct ffmpeg command for H.264 with baseline profile and ultrafast preset
    ffmpeg_cmd = [
        'ffmpeg',
        '-y',  # Overwrite output file
        '-i', input_path,
        '-c:v', 'libx264',
        '-profile:v', 'baseline',
        '-preset', 'ultrafast',
        '-crf', str(quality_factor),
        '-pix_fmt', 'yuv420p',
        output_path
    ]
    
    #print(f"Applying H.264 encoding with baseline profile and ultrafast preset...")
    #print(f"Command: {' '.join(ffmpeg_cmd)}")
    
    try:
        import subprocess
        result = subprocess.run(ffmpeg_cmd, capture_output=True, text=True)
        
        if result.returncode == 0:
            #print(f"H.264 encoded video saved as: {output_path}")
            # Remove the temporary file
            os.remove(input_path)
            #print(f"Temporary file {input_path} removed")
        else:
            print(f"FFmpeg error: {result.stderr}")
            print("Keeping original file with OpenCV encoding")
    
    except Exception as e:
        print(f"Error running ffmpeg: {e}")
        print("Keeping original file with OpenCV encoding")

def check_ffmpeg():
    """Check if ffmpeg is available in the system."""
    try:
        import subprocess
        subprocess.run(['ffmpeg', '-version'], capture_output=True, check=True)
        return True
    except (subprocess.CalledProcessError, FileNotFoundError):
        return False

def get_media_info(filename):
    command = [
        "ffprobe",
        "-v", "quiet",
        "-print_format", "json",
        "-show_format",
        "-show_streams",
        filename
    ]
    try:
        result = subprocess.run(command, capture_output=True, text=True, check=True)
        return json.loads(result.stdout)
    except subprocess.CalledProcessError as e:
        print(f"Error running ffprobe: {e}")
        print(f"Stderr: {e.stderr}")
        return None

def generate_white_noise_video(filename, duration, fps, width, height, noise_dim, quality):
    """
    Generates an MP4 video file of pure white noise.
    
    Args:
        filename (str): The output filename (e.g., 'white_noise.mp4').
        duration (int): The duration of the video in seconds.
        fps (int): The frames per second.
        width (int): The width of the video frame in pixels.
        height (int): The height of the video frame in pixels.
    """
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    out = cv2.VideoWriter(filename, fourcc, fps, (width, height), isColor=True)

    total_frames = duration * fps
    for _ in range(total_frames):
        frame = np.full((height, width, 3), (255, 0, 0), dtype=np.uint8) # Blue color. shape in numpy is (rows,columns))
        # Generate a frame of random grayscale pixel values
        rand_arr = np.random.randint(0, 256, size=(noise_dim, noise_dim), dtype=np.uint8)
        rand_image = np.stack([rand_arr, rand_arr, rand_arr], axis=-1)
        frame[0:noise_dim, 0:noise_dim] = rand_image

        out.write(frame)

    out.release()
    #print(f"White noise video '{filename}' generated successfully.")
    apply_h264_encoding(filename, quality_factor=quality) # try quality factor later


# --- Example usage ---
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Noise image generator.")
    # I used columns, rows instead of width,height because of argparse reserving -h
    parser.add_argument("-c", "--columns", type=int, default=1920, help="width (default: 1920).")
    parser.add_argument("-r", "--rows", type=int, default=1080, help="height (default: 1080).")
    parser.add_argument("-f", "--fps", type=int, default=5, help="framerate (default: 5).")
    parser.add_argument("-d", "--duration", type=int, default=4, help="duration. Set to desired GoV length (default: 4).")
    parser.add_argument("-n", "--noise", type=int, help="noise square dimensions.")
    parser.add_argument("-q", "--quality", type=int, default=23, help="h264 crf level.")
    parser.add_argument("-o", "--outfile", type=str, default="white_noise.mp4", help="output filename (default: white_noise.mp4).")
    args = parser.parse_args()
    if args.noise is None:
        args.noise = min(args.columns,args.rows)
    noise_dim = min((args.noise,args.columns,args.rows))
    generate_white_noise_video(args.outfile, args.duration, args.fps, args.columns, args.rows,noise_dim, args.quality)
    media_info = get_media_info(get_encoded_filename(args.outfile))

    if media_info:
        #print(json.dumps(media_info, indent=2))
        # Access specific information, e.g., duration
        if 'format' in media_info and 'duration' in media_info['format']:
            rate = float(media_info['format']['bit_rate']) / 1000.0
            print(f"Bitrate: {rate} Kbps")


