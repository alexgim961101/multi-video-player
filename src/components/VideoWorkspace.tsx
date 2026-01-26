/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useCallback, useEffect } from 'react';
import { Upload, FileVideo, Play, Pause, LayoutGrid, Move } from 'lucide-react';
import type { VideoInstance, LayoutMode, GridConfig } from '../types';
import { DraggableVideo } from './DraggableVideo';

export const VideoWorkspace: React.FC = () => {
    // Mode State
    const [mode, setMode] = useState<LayoutMode>('selection');
    const [gridConfig, setGridConfig] = useState<GridConfig>({ rows: 2, cols: 2 });

    // Video State
    const [videos, setVideos] = useState<VideoInstance[]>([]);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isDraggingOver, setIsDraggingOver] = useState(false);
    const [globalSpeed, setGlobalSpeed] = useState(1.0);
    const [globalIsPlaying, setGlobalIsPlaying] = useState(false);
    const [showHelp, setShowHelp] = useState(false);

    // Refs for child videos to allow global seeking
    const videoRefs = React.useRef<Map<string, any>>(new Map());

    // --- Selection Handlers ---
    const handleVideoFocus = (id: string) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            next.add(id);
            return next;
        });
    };

    const handleVideoToggle = (id: string) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleDeselectAll = () => setSelectedIds(new Set());

    // --- Custom Mode Handlers ---
    const handleCustomDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDraggingOver(false);
        const files = Array.from(e.dataTransfer.files).filter(file => file.type.startsWith('video/'));
        if (files.length === 0) return;

        // Calculate drop position relative to container
        const rect = e.currentTarget.getBoundingClientRect();
        const dropX = e.clientX - rect.left;
        const dropY = e.clientY - rect.top;

        const newVideos: VideoInstance[] = files.map((file, index) => ({
            id: self.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            url: URL.createObjectURL(file),
            file,
            // Place at cursor, stacking slightly if multiple
            position: { x: dropX + (index * 20), y: dropY + (index * 20) },
            size: { width: 640, height: 360 }, // Larger default size
            rotation: 0,
            playbackRate: globalSpeed,
            isPlaying: false,
        }));

        setVideos(prev => [...prev, ...newVideos]);
        // Auto select newly dropped
        if (newVideos.length > 0) {
            setSelectedIds(prev => {
                const next = new Set(prev);
                newVideos.forEach(v => next.add(v.id));
                return next;
            });
        }
    }, [globalSpeed]);

    // --- Grid Mode Handlers ---
    const handleGridCellDrop = useCallback((e: React.DragEvent, cellIndex: number) => {
        e.preventDefault();
        const files = Array.from(e.dataTransfer.files).filter(file => file.type.startsWith('video/'));
        if (files.length === 0) return;
        const file = files[0]; // Only take first file per cell drop

        const newVideo: VideoInstance & { cellIndex?: number } = {
            id: self.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            url: URL.createObjectURL(file),
            file,
            position: { x: 0, y: 0 },
            size: { width: 100, height: 100 },
            rotation: 0,
            playbackRate: globalSpeed,
            isPlaying: false,
            cellIndex
        };

        setVideos(prev => {
            // Remove existing video in this cell if any
            const filtered = prev.filter((v: any) => v.cellIndex !== cellIndex);
            return [...filtered, newVideo];
        });
        setSelectedIds(prev => {
            const next = new Set(prev);
            next.add(newVideo.id);
            return next;
        });

    }, [globalSpeed]);

    // --- Common Handlers ---
    const handleDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDraggingOver(true); }, []);
    const handleDragLeave = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDraggingOver(false); }, []);

    const removeVideo = (id: string) => {
        setVideos(prev => {
            const target = prev.find(v => v.id === id);
            if (target) URL.revokeObjectURL(target.url);
            return prev.filter(v => v.id !== id);
        });
        setSelectedIds(prev => {
            const next = new Set(prev);
            next.delete(id);
            return next;
        });
        videoRefs.current.delete(id);
    };

    const updateVideo = (id: string, updates: Partial<VideoInstance>) => {
        setVideos(prev => prev.map(v => v.id === id ? { ...v, ...updates } : v));
    };

    const toggleAllPlay = useCallback(() => {
        setGlobalIsPlaying(prev => {
            const newState = !prev;
            setVideos(currVideos => currVideos.map(v => ({ ...v, isPlaying: newState })));
            return newState;
        });
    }, []);

    const updateAllSpeed = (e: React.ChangeEvent<HTMLInputElement>) => {
        const speed = Number(e.target.value);
        setGlobalSpeed(speed);
        setVideos(prev => prev.map(v => ({ ...v, playbackRate: speed })));
    };

    // --- Keyboard Handlers ---
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'F1') { e.preventDefault(); setShowHelp(prev => !prev); return; }
            if (e.code === 'Space') { e.preventDefault(); toggleAllPlay(); return; }

            const hasSelection = selectedIds.size > 0;
            const targetIds = hasSelection ? Array.from(selectedIds) : Array.from(videoRefs.current.keys());

            // Handle Seek / Speed for Targets
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                targetIds.forEach(id => videoRefs.current.get(id)?.seekRelative(-10));

                // Rotation (Only supported via Ctrl + Arrow)
                if (e.ctrlKey) {
                    setVideos(prev => prev.map(v => targetIds.includes(v.id) ? { ...v, rotation: v.rotation - 5 } : v));
                }

            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                targetIds.forEach(id => videoRefs.current.get(id)?.seekRelative(10));
                if (e.ctrlKey) {
                    setVideos(prev => prev.map(v => targetIds.includes(v.id) ? { ...v, rotation: v.rotation + 5 } : v));
                }

            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                // This logic is tricky for mixed speeds.
                // Simplification: Increment individual speeds if selected, or global if not.
                // Actually, user wants to control selected.
                // If selected, we increment their speed.

                setVideos(prev => prev.map(v => {
                    if (targetIds.includes(v.id)) {
                        return { ...v, playbackRate: Math.min(10.0, v.playbackRate + 0.1) };
                    }
                    return v;
                }));
                if (!hasSelection) {
                    setGlobalSpeed(prev => Math.min(10.0, prev + 0.1));
                }

            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setVideos(prev => prev.map(v => {
                    if (targetIds.includes(v.id)) {
                        return { ...v, playbackRate: Math.max(0.1, v.playbackRate - 0.1) };
                    }
                    return v;
                }));
                if (!hasSelection) {
                    setGlobalSpeed(prev => Math.max(0.1, prev - 0.1));
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [toggleAllPlay, selectedIds, globalSpeed]);


    // --- Renderers ---

    const renderModeSelection = () => (
        <div className="flex flex-col items-center justify-center h-full gap-8 animate-fade-in">
            <h1 className="text-5xl font-bold text-white mb-8 tracking-tight">Select Layout Mode</h1>
            <div className="flex gap-8">
                <button
                    onClick={() => setMode('grid-config')}
                    className="group bg-gray-800 hover:bg-blue-600 p-8 rounded-3xl border-2 border-gray-700 hover:border-blue-400 transition-all w-64 flex flex-col items-center gap-4"
                >
                    <LayoutGrid size={64} className="text-gray-400 group-hover:text-white transition-colors" />
                    <span className="text-xl font-bold text-gray-300 group-hover:text-white">Grid Layout</span>
                    <span className="text-sm text-gray-500 group-hover:text-blue-200 text-center">Structured grid with fixed cells. Perfect for CCTV walls.</span>
                </button>
                <button
                    onClick={() => setMode('custom')}
                    className="group bg-gray-800 hover:bg-purple-600 p-8 rounded-3xl border-2 border-gray-700 hover:border-purple-400 transition-all w-64 flex flex-col items-center gap-4"
                >
                    <Move size={64} className="text-gray-400 group-hover:text-white transition-colors" />
                    <span className="text-xl font-bold text-gray-300 group-hover:text-white">Custom Layout</span>
                    <span className="text-sm text-gray-500 group-hover:text-purple-200 text-center">Free positioning and sizing. Total freedom.</span>
                </button>
            </div>
        </div>
    );

    const renderGridConfig = () => (
        <div className="flex flex-col items-center justify-center h-full gap-8">
            <h2 className="text-3xl font-bold text-white">Grid Configuration</h2>
            <div className="bg-gray-800 p-8 rounded-2xl border border-gray-700 flex flex-col gap-6 w-96">
                <div>
                    <label className="block text-gray-400 mb-2 text-sm">Rows (Horizontal)</label>
                    <input
                        type="number" min="1" max="10"
                        value={gridConfig.rows}
                        onChange={e => setGridConfig({ ...gridConfig, rows: Math.max(1, Number(e.target.value)) })}
                        className="w-full bg-gray-900 border border-gray-700 rounded-lg p-3 text-white focus:border-blue-500 outline-none"
                    />
                </div>
                <div>
                    <label className="block text-gray-400 mb-2 text-sm">Columns (Vertical)</label>
                    <input
                        type="number" min="1" max="10"
                        value={gridConfig.cols}
                        onChange={e => setGridConfig({ ...gridConfig, cols: Math.max(1, Number(e.target.value)) })}
                        className="w-full bg-gray-900 border border-gray-700 rounded-lg p-3 text-white focus:border-blue-500 outline-none"
                    />
                </div>
                <button
                    onClick={() => setMode('grid')}
                    className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-lg mt-2 transition-colors"
                >
                    Start Grid Mode
                </button>
                <button
                    onClick={() => setMode('selection')}
                    className="text-gray-500 hover:text-white text-sm"
                >
                    Back to Selection
                </button>
            </div>
        </div>
    );

    const renderWorkspaceContent = () => {
        if (mode === 'custom') {
            return (
                <div
                    className="w-full h-full relative"
                    onDrop={handleCustomDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onClick={handleDeselectAll}
                >
                    {/* Background */}
                    <div className="absolute inset-0 opacity-10 pointer-events-none"
                        style={{ backgroundImage: 'radial-gradient(#4b5563 1px, transparent 1px)', backgroundSize: '24px 24px' }}>
                    </div>

                    {videos.length === 0 && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                            <div className={`p-12 border-4 border-dashed rounded-3xl flex flex-col items-center gap-6 transition-colors ${isDraggingOver ? 'border-blue-500 bg-blue-500/10' : 'border-gray-700 text-gray-500'}`}>
                                <div className={`p-6 rounded-full ${isDraggingOver ? 'bg-blue-500 text-white' : 'bg-gray-800 text-gray-600'}`}>
                                    {isDraggingOver ? <Upload size={48} /> : <FileVideo size={48} />}
                                </div>
                                <div className="text-center">
                                    <h3 className={`text-2xl font-bold mb-2 ${isDraggingOver ? 'text-blue-400' : 'text-gray-400'}`}>
                                        {isDraggingOver ? 'Drop Videos Here' : 'Drag & Drop Videos'}
                                    </h3>
                                    <p className="text-gray-500">MP4, WebM files supported</p>
                                </div>
                            </div>
                        </div>
                    )} {/* End Initial Empty State */}

                    {videos.map(video => (
                        <DraggableVideo
                            key={video.id}
                            ref={(el) => {
                                if (el) videoRefs.current.set(video.id, el);
                                else videoRefs.current.delete(video.id);
                            }}
                            video={video}
                            onRemove={removeVideo}
                            onUpdate={updateVideo}
                            onSelect={handleVideoFocus}
                            onToggleSelect={handleVideoToggle}
                            isSelected={selectedIds.has(video.id)}
                        />
                    ))}
                </div>
            );
        }

        if (mode === 'grid') {
            return (
                <div
                    className="w-full h-full grid p-4 gap-4 bg-gray-950"
                    style={{
                        gridTemplateColumns: `repeat(${gridConfig.cols}, minmax(0, 1fr))`,
                        gridTemplateRows: `repeat(${gridConfig.rows}, minmax(0, 1fr))`
                    }}
                    onClick={handleDeselectAll}
                >
                    {Array.from({ length: gridConfig.rows * gridConfig.cols }).map((_, idx) => {
                        // Find video for this cell
                        const video = videos.find((v: any) => v.cellIndex === idx);

                        return (
                            <div
                                key={idx}
                                onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('bg-blue-500/20'); }}
                                onDragLeave={(e) => { e.preventDefault(); e.currentTarget.classList.remove('bg-blue-500/20'); }}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    e.currentTarget.classList.remove('bg-blue-500/20');
                                    handleGridCellDrop(e, idx);
                                }}
                                onClick={(e) => {
                                    e.stopPropagation(); // Stop bubble so parent doesn't deselect immediately
                                    if (video) handleVideoFocus(video.id);
                                    else handleDeselectAll();
                                }}
                                className={`relative border-2 rounded-xl overflow-hidden flex items-center justify-center transition-all
                                    ${video && selectedIds.has(video.id) ? 'border-blue-500 ring-2 ring-blue-500/30' : 'border-gray-800 bg-gray-900'}
                                    ${!video ? 'border-dashed' : ''}
                                `}
                            >
                                {!video ? (
                                    <span className="text-gray-700 font-bold text-xl select-none text-opacity-30">
                                        Slot {idx + 1}
                                    </span>
                                ) : (
                                    <DraggableVideo
                                        ref={(el) => {
                                            if (el) videoRefs.current.set(video.id, el);
                                            else videoRefs.current.delete(video.id);
                                        }}
                                        video={video}
                                        onRemove={removeVideo}
                                        onUpdate={updateVideo}
                                        onSelect={handleVideoFocus}
                                        onToggleSelect={handleVideoToggle}
                                        isSelected={selectedIds.has(video.id)}
                                        disabled={true}
                                        fitToContainer={true}
                                        // For grid mode, we force style to fill container.
                                        // Reset transform to avoid double rotation or positioning if Draggable interferes,
                                        // but Draggable just sets transform on the div.
                                        style={{ position: 'relative', width: '100%', height: '100%', top: 0, left: 0, transform: 'none' }}
                                    />
                                )}
                            </div>
                        );
                    })}
                </div>
            );
        }
        return null;
    };

    return (
        <div className="w-screen h-screen overflow-hidden bg-gray-950 flex flex-col text-white font-sans">
            {/* Global Control Bar - Visible in both modes? Yes. */}
            {(mode === 'custom' || mode === 'grid') && (
                <div className="z-50 bg-gray-900 border-b border-gray-800 p-4 shadow-lg flex items-center gap-8 justify-center shrink-0">
                    <div className="flex items-center gap-4">
                        <button onClick={() => setMode('selection')} className="text-gray-500 hover:text-white mr-4 flex items-center gap-1">
                            <LayoutGrid size={16} /> Mode
                        </button>
                        <h1 className="font-bold text-white tracking-tight mr-4">Multi-Cam Player</h1>

                        <button
                            onClick={toggleAllPlay}
                            className={`flex items-center gap-2 px-6 py-2 rounded-full font-bold transition-all ${globalIsPlaying ? 'bg-red-500 hover:bg-red-600 text-white' : 'bg-blue-500 hover:bg-blue-600 text-white'}`}
                        >
                            {globalIsPlaying ? <><Pause size={20} /> Pause ALL</> : <><Play size={20} /> Play ALL</>}
                        </button>
                    </div>

                    <div className="flex items-center gap-3 bg-gray-800 py-2 px-4 rounded-lg border border-gray-700">
                        <span className="text-gray-400 text-sm font-medium">Global Speed</span>
                        <input
                            type="range"
                            min="0.1"
                            max="10.0"
                            step="0.1"
                            value={globalSpeed}
                            onChange={updateAllSpeed}
                            className="w-32 accent-blue-500 h-2 bg-gray-600 rounded-lg appearance-none cursor-pointer"
                        />
                        <span className="text-white font-mono w-12 text-center">{globalSpeed.toFixed(1)}x</span>
                    </div>
                </div>
            )}

            <div className="flex-1 relative overflow-hidden">
                {mode === 'selection' && renderModeSelection()}
                {mode === 'grid-config' && renderGridConfig()}
                {(mode === 'custom' || mode === 'grid') && renderWorkspaceContent()}
            </div>

            {/* Help Modal */}
            {showHelp && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[100]" onClick={() => setShowHelp(false)}>
                    <div className="bg-gray-800 p-8 rounded-2xl shadow-2xl max-w-md w-full border border-gray-700" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-2xl font-bold text-white">Keyboard Shortcuts</h2>
                            <button onClick={() => setShowHelp(false)} className="text-gray-400 hover:text-white">✕</button>
                        </div>
                        <div className="space-y-4">
                            <div className="flex justify-between border-b border-gray-700 pb-2">
                                <span className="text-gray-300">Spacebar</span>
                                <span className="font-mono text-blue-400">Play / Pause All</span>
                            </div>
                            <div className="flex justify-between border-b border-gray-700 pb-2">
                                <span className="text-gray-300">Click Video</span>
                                <span className="font-mono text-blue-400">Select / Focus</span>
                            </div>
                            <div className="flex justify-between border-b border-gray-700 pb-2">
                                <span className="text-gray-300">Left / Right Arrow</span>
                                <span className="font-mono text-blue-400">-10s / +10s Seek</span>
                            </div>
                            <div className="flex justify-between border-b border-gray-700 pb-2">
                                <span className="text-gray-300">Up / Down Arrow</span>
                                <span className="font-mono text-blue-400">Speed +/- 0.1</span>
                            </div>
                            <div className="flex justify-between border-b border-gray-700 pb-2">
                                <span className="text-gray-300">Ctrl + ← / →</span>
                                <span className="font-mono text-blue-400">Rotate Selected</span>
                            </div>
                            <div className="flex justify-between border-b border-gray-700 pb-2">
                                <span className="text-gray-300">F1</span>
                                <span className="font-mono text-blue-400">Toggle Help</span>
                            </div>
                        </div>
                        <p className="mt-6 text-center text-gray-500 text-sm">Click anywhere to close</p>
                    </div>
                </div>
            )}
        </div>
    );
};
