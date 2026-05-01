import React from "react";

interface AvatarProps {
  src?: string | null;
  name?: string;
  className?: string;
}

const Avatar: React.FC<AvatarProps> = ({ src, name, className = "" }) => {
  if (src) {
    return <img src={src} alt={name || "Avatar"} className={`rounded-full object-cover ${className}`} />;
  }
  
  const initial = name ? name.charAt(0).toUpperCase() : "?";
  
  return (
    <div className={`rounded-full flex items-center justify-center bg-primary text-primary-foreground font-bold ${className}`}>
      {initial}
    </div>
  );
};

export default Avatar;
