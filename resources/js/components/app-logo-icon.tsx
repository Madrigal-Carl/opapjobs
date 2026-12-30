import type { ImgHTMLAttributes } from 'react';

/** The OPAP icon. Decorative: the brand name always sits beside it. */
export default function AppLogoIcon(
    props: ImgHTMLAttributes<HTMLImageElement>,
) {
    return <img src="/images/opap-icon.png" alt="" {...props} />;
}
