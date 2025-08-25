import { cn } from '@/lib/utils';

interface GradientTextProps {
  children: React.ReactNode;
  className?: string;
  gradient?: 'primary' | 'secondary' | 'success';
}

export function GradientText({ 
  children, 
  className,
  gradient = 'primary' 
}: GradientTextProps) {
  const gradients = {
    primary: 'linear-gradient(135deg, #2196F3, #673AB7)',
    secondary: 'linear-gradient(135deg, #673AB7, #2196F3)',
    success: 'linear-gradient(135deg, #4CAF50, #45a049)'
  };

  return (
    <span 
      className={cn("font-bold", className)}
      style={{
        background: gradients[gradient],
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        backgroundClip: 'text',
        textShadow: '0 2px 10px rgba(33, 150, 243, 0.1)'
      }}
    >
      {children}
    </span>
  );
}