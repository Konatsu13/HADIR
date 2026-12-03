import type { ImgHTMLAttributes } from 'react';

export default function AppLogoIcon(props: ImgHTMLAttributes<HTMLImageElement>) {
    const { className, ...imageProps } = props;

    return (
        <img
            {...imageProps}
            src="/hadir-logo.png"
            alt="HADIR"
            className={className}
        />
    );
}
