export function resolveImageUrl(path) {
    if (!path || typeof path !== 'string') return null;
    if (
        path.startsWith('http://') ||
        path.startsWith('https://') ||
        path.startsWith('/') ||
        path.startsWith('blob:') ||
        path.startsWith('data:')
    ) {
        return path;
    }
    return `/storage/${path}`;
}

export function optimizeImageUrl(path, { width = 400, quality = 80 } = {}) {
    const url = resolveImageUrl(path);
    if (!url) return null;

    if (url.includes('ik.imagekit.io/') && !url.toLowerCase().endsWith('.svg') && !url.includes('tr=')) {
        const separator = url.includes('?') ? '&' : '?';
        return `${url}${separator}tr=w-${width},q-${quality},f-auto`;
    }

    return url;
}

