import '@fontsource/saira-condensed/600.css';
import '@fontsource/saira-condensed/800.css';
import '@fontsource/saira-semi-condensed/400.css';
import '@fontsource/saira-semi-condensed/500.css';
import '@fontsource/saira-semi-condensed/600.css';
import '@fontsource/kanit/latin-800.css';
import '@fontsource/kanit/latin-800-italic.css';
import '@fontsource/rokkitt/latin-900.css';
import { createRoot } from 'react-dom/client';
import { loadCrests } from './store/crests';
import { App } from './ui/App';
import './ui/styles.css';
import './ui/liga.css';

void loadCrests();
createRoot(document.getElementById('root')!).render(<App />);
