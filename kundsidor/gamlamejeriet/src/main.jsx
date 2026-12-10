import { hydrateRoot } from 'react-dom/client';
import { PAGES } from './pages.jsx';
import './styles.css';

// Vilken sida det är står i data-page på #app (satt av förrenderingen).
const app = document.getElementById('app');
const page = PAGES.find((p) => p.path === app.dataset.page) || PAGES[0];
const Page = page.komponent;
hydrateRoot(app, <Page />);
