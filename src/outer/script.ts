import { appFromHash, desktopLink, showFallback, startClock } from './v2/RoomChrome';

startClock();
import('./v2/SpatialPortfolio')
    .then(({ default: SpatialPortfolio }) => new SpatialPortfolio())
    .catch((error) => {
        console.warn('The spatial view is unavailable.', error);
        showFallback();
        const app = appFromHash();
        if (app) window.location.replace(desktopLink(app));
    });
