// Förrendering: varje sida blir färdig HTML vid bygget.
import { renderToString } from 'react-dom/server';
import { PAGES } from './pages.jsx';
import './styles.css';
export { DRAFT } from './data.js';
export { PAGES };

export const render = (path) => {
  const Page = PAGES.find((p) => p.path === path).komponent;
  return renderToString(<Page />);
};
