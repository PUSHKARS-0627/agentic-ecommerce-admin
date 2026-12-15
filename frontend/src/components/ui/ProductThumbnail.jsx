import { useState } from 'react';
import { Package } from 'lucide-react';

export function ProductThumbnail({ imageUrl, name, size = 'md' }) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'lg' ? 'h-20 w-20' : size === 'sm' ? 'h-9 w-9' : 'h-10 w-10';

  if (imageUrl && !imgFailed) {
    return (
      <img
        src={imageUrl}
        alt={name}
        onError={() => setImgFailed(true)}
        className={`${dims} rounded-md object-cover border border-line bg-zinc-50 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${dims} rounded-md border border-line bg-zinc-100 flex items-center justify-center text-zinc-500 shrink-0`}
      aria-label={name}
    >
      <Package className={size === 'lg' ? 'h-7 w-7' : 'h-4 w-4'} />
    </div>
  );
}
