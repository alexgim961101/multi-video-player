import React, { useRef, useEffect, useState, useImperativeHandle } from 'react';
import Draggable from 'react-draggable';
import { Resizable } from 'react-resizable';
import type { ResizeCallbackData } from 'react-resizable';
import { X, RotateCw, GripHorizontal, Play, Pause, Square } from 'lucide-react';
import type { VideoInstance } from '../types';
import 'react-resizable/css/styles.css';

interface DraggableVideoProps {
    video: VideoInstance;
    onRemove: (id: string) => void;
    onUpdate: (id: string, updates: Partial<VideoInstance>) => void;
    onSelect: (id: string) => void; // Becomes Focus (Add)
    onToggleSelect: (id: string) => void; // New Toggle
    isSelected: boolean;
    style?: React.CSSProperties;
    disabled?: boolean;
    fitToContainer?: boolean;
}

export interface DraggableVideoHandle {
    seekRelative: (seconds: number) => void;
}

export const DraggableVideo = React.forwardRef<DraggableVideoHandle, DraggableVideoProps>(({
    video,
    onRemove,
    onUpdate,
    onSelect, // Acts as Focus (Add)
    onToggleSelect,
    isSelected,
    style,
    disabled,
    fitToContainer // New prop
}, ref) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const nodeRef = useRef(null);

    // Logic Refs
    const isDragging = useRef(false);
    const wasSelectedAtMouseDown = useRef(false);

    // Local state for UI feedback, synced with video actual state
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);

    useImperativeHandle(ref, () => ({
        seekRelative: (seconds: number) => {
            if (videoRef.current) {
                videoRef.current.currentTime = Math.max(0, Math.min(videoRef.current.duration || 0, videoRef.current.currentTime + seconds));
                setCurrentTime(videoRef.current.currentTime);
            }
        }
    }));

    // Sync Global/Local Playback Rate
    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.playbackRate = video.playbackRate;
        }
    }, [video.playbackRate]);

    // Sync Play/Pause
    useEffect(() => {
        if (videoRef.current) {
            if (video.isPlaying) {
                videoRef.current.play().catch(() => { });
                setIsPlaying(true);
            } else {
                videoRef.current.pause();
                setIsPlaying(false);
            }
        }
    }, [video.isPlaying]);

    // Keyboard Shortcuts for Selected Video
    useEffect(() => {
        if (!isSelected) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (!videoRef.current) return;

            // Ignore if Ctrl is pressed (handled by parent for rotation)
            if (e.ctrlKey) return;

            switch (e.key) {
                case 'ArrowLeft':
                    e.preventDefault();
                    videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
                    setCurrentTime(videoRef.current.currentTime);
                    break;
                case 'ArrowRight':
                    e.preventDefault();
                    videoRef.current.currentTime = Math.min(duration, videoRef.current.currentTime + 10);
                    setCurrentTime(videoRef.current.currentTime);
                    break;
                case 'ArrowUp':
                    e.preventDefault();
                    onUpdate(video.id, { playbackRate: Math.min(10.0, video.playbackRate + 0.1) });
                    break;
                case 'ArrowDown':
                    e.preventDefault();
                    onUpdate(video.id, { playbackRate: Math.max(0.1, video.playbackRate - 0.1) });
                    break;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isSelected, duration, video.playbackRate, video.id, onUpdate]);

    const togglePlay = (e?: React.MouseEvent) => {
        e?.stopPropagation(); // Prevent bubbling to select handler if intended, but selection is on container.
        const newState = !video.isPlaying;
        onUpdate(video.id, { isPlaying: newState });
    };

    const handleResize = (_e: React.SyntheticEvent, { size }: ResizeCallbackData) => {
        onUpdate(video.id, { size: { width: size.width, height: size.height } });
    };

    const handleSpeedChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        onUpdate(video.id, { playbackRate: Number(e.target.value) });
    };

    const handleTimeUpdate = () => {
        if (videoRef.current) {
            setCurrentTime(videoRef.current.currentTime);
        }
    };

    const handleLoadedMetadata = () => {
        if (videoRef.current) {
            setDuration(videoRef.current.duration);
        }
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        const time = Number(e.target.value);
        if (videoRef.current) {
            videoRef.current.currentTime = time;
            setCurrentTime(time);
        }
    };

    const formatTime = (time: number) => {
        const minutes = Math.floor(time / 60);
        const seconds = Math.floor(time % 60);
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    };

    const renderContent = () => (
        <div
            className={`bg-gray-800 rounded-lg shadow-xl border overflow-hidden flex flex-col transition-colors ${isSelected ? 'border-blue-500 ring-2 ring-blue-500/50' : 'border-gray-700'}`}
            style={{
                width: fitToContainer ? '100%' : video.size.width,
                height: fitToContainer ? '100%' : video.size.height
            }}
        >
            {/* Header */}
            <div className={`drag-handle p-2 flex items-center justify-between cursor-move transition-colors h-10 shrink-0 ${isSelected ? 'bg-blue-900/50' : 'bg-gray-700 hover:bg-gray-600'}`}>
                <div className="flex items-center gap-2 text-gray-300">
                    <GripHorizontal size={18} />
                    <span className="text-xs font-mono truncate max-w-[150px]">{video.file.name}</span>
                </div>
                <button
                    onClick={(e) => { e.stopPropagation(); onRemove(video.id); }}
                    className="text-gray-400 hover:text-red-400 p-1 rounded hover:bg-gray-800 transition-all pointer-events-auto"
                >
                    <X size={16} />
                </button>
            </div>

            {/* Video Area */}
            <div className="relative flex-1 bg-black overflow-hidden group">
                <video
                    ref={videoRef}
                    src={video.url}
                    className="w-full h-full object-contain"
                    playsInline
                    onClick={togglePlay}
                    onEnded={() => onUpdate(video.id, { isPlaying: false })}
                    onTimeUpdate={handleTimeUpdate}
                    onLoadedMetadata={handleLoadedMetadata}
                />

                {/* Hover Overlay */}
                <div className="absolute bottom-0 left-0 right-0 bg-black/80 p-3 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col gap-2 pointer-events-auto">

                    {/* Progress Bar Row */}
                    <div className="flex items-center gap-2 text-xs text-gray-300 font-mono w-full">
                        <span>{formatTime(currentTime)}</span>
                        <input
                            type="range"
                            min="0"
                            max={duration || 0}
                            value={currentTime}
                            onChange={handleSeek}
                            onClick={(e) => e.stopPropagation()}
                            className="flex-1 accent-blue-500 h-1.5 bg-gray-600 rounded-lg appearance-none cursor-pointer"
                        />
                        <span>{formatTime(duration)}</span>
                    </div>

                    {/* Controls Row */}
                    <div className="flex items-center justify-between text-white text-xs">
                        <button onClick={togglePlay} className="hover:text-blue-400 p-1">
                            {isPlaying ? <Pause size={18} /> : <Play size={18} />}
                        </button>

                        <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1 bg-gray-700/50 px-2 py-1 rounded">
                                <span className="font-mono text-[10px] text-gray-400">Speed</span>
                                <input
                                    type="range"
                                    min="0.1"
                                    max="10.0"
                                    step="0.1"
                                    value={video.playbackRate}
                                    onChange={handleSpeedChange}
                                    className="w-16 accent-blue-500 h-1"
                                />
                                <span className="font-mono min-w-[30px] text-right">{video.playbackRate.toFixed(1)}x</span>
                            </div>
                        </div>
                    </div>

                    {/* Rotation Display (Read-Only) */}
                    {Math.abs(video.rotation) > 0 && (
                        <div className="text-right text-[10px] text-gray-400 font-mono border-t border-white/10 pt-1 mt-1">
                            <RotateCw size={10} className="inline mr-1" />
                            {Math.round(video.rotation)}°
                        </div>
                    )}

                </div>
            </div>
        </div>
    );

    return (
        <Draggable
            handle=".drag-handle"
            defaultPosition={video.position}
            nodeRef={nodeRef}
            disabled={disabled || fitToContainer}
            onStart={() => {
                isDragging.current = false;
            }}
            onDrag={() => {
                isDragging.current = true;
            }}
            onStop={(_e, data) => {
                if (isDragging.current) {
                    onUpdate(video.id, { position: { x: data.x, y: data.y } });
                }
                // Reset drag state handled by start
            }}
            onMouseDown={() => {
                wasSelectedAtMouseDown.current = isSelected;
                if (!isSelected) {
                    onSelect(video.id); // Focus (Add) immediately so it pops to front/selects
                }
            }}
        >
            <div
                ref={nodeRef}
                className="absolute"
                style={{
                    ...style,
                    zIndex: isSelected ? 20 : 10,
                    width: fitToContainer ? '100%' : 'auto',
                    height: fitToContainer ? '100%' : 'auto'
                }}
                onClick={(e) => {
                    e.stopPropagation();
                    // If we didn't drag, and it WAS selected at mousedown, then this is a toggle request (Deselect)
                    // If it wasn't selected, onMouseDown already selected it, so we don't toggle off.
                    if (!isDragging.current && wasSelectedAtMouseDown.current) {
                        onToggleSelect(video.id);
                    }
                }}
            >
                {/* Rotation Wrapper */}
                <div
                    style={{
                        transform: `rotate(${video.rotation}deg)`,
                        transformOrigin: 'center center',
                        transition: 'transform 0.1s ease-out',
                        width: fitToContainer ? '100%' : 'auto',
                        height: fitToContainer ? '100%' : 'auto'
                    }}
                    className="relative"
                >
                    {fitToContainer ? (
                        renderContent()
                    ) : (
                        <Resizable
                            width={video.size.width}
                            height={video.size.height}
                            onResize={handleResize}
                            resizeHandles={['se']} // South-East handle only for simplicity
                            handle={
                                <div className="absolute bottom-0 right-0 w-6 h-6 cursor-se-resize flex items-center justify-center text-blue-500 hover:text-blue-300 z-50">
                                    <Square size={16} fill="currentColor" className="opacity-70" />
                                </div>
                            }
                        >
                            {renderContent()}
                        </Resizable>
                    )}
                </div>
            </div>
        </Draggable>
    );
});

DraggableVideo.displayName = "DraggableVideo";
