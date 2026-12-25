import { createRoot } from 'react-dom/client';
import '@fontsource/chakra-petch/latin-400.css';
import '@fontsource/chakra-petch/latin-600.css';
import '@fontsource/chakra-petch/latin-700.css';
import '@fontsource/chakra-petch/latin-600-italic.css';
import '@fontsource/chakra-petch/latin-700-italic.css';
import './styles.css';
import App from './App';

const mount = () => createRoot(document.getElementById('root')!).render(<App />);
// In-world signage is drawn to canvas once, so wait briefly for the typeface.
const fonts = Promise.all([
  document.fonts.load('700 40px "Chakra Petch"'),
  document.fonts.load('600 40px "Chakra Petch"'),
  document.fonts.load('italic 700 40px "Chakra Petch"'),
]);
void Promise.race([fonts, new Promise((r) => setTimeout(r, 1500))]).then(mount, mount);
