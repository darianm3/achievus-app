'use client';

export function VideoBackground() {
  return (
    <div 
      className="fixed top-0 left-0 w-full z-0 pointer-events-none overflow-hidden"
      style={{
        height: '40vh',
        mask: `linear-gradient(to bottom, 
          rgba(0, 0, 0, 1) 0%,
          rgba(0, 0, 0, 1) 60%,
          rgba(0, 0, 0, 0.8) 75%,
          rgba(0, 0, 0, 0.4) 85%,
          rgba(0, 0, 0, 0) 100%
        )`,
        WebkitMask: `linear-gradient(to bottom, 
          rgba(0, 0, 0, 1) 0%,
          rgba(0, 0, 0, 1) 60%,
          rgba(0, 0, 0, 0.8) 75%,
          rgba(0, 0, 0, 0.4) 85%,
          rgba(0, 0, 0, 0) 100%
        )`
      }}
    >
      <video
        autoPlay
        muted
        playsInline
        className="w-full h-full object-cover opacity-80"
        style={{ filter: 'blur(1px)' }}
        onLoadedMetadata={(e) => {
          const video = e.target as HTMLVideoElement;
          video.playbackRate = 0.05;
        }}
      >
        <source src="/background-video.mp4" type="video/mp4" />
      </video>
    </div>
  );
}