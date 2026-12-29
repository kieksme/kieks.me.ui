import BrandExample from '../../components/BrandExample.astro';
export default { title: 'Moleküle/FaqItem', component: BrandExample };
export const Hell = { args: { kind: 'FaqItem' } };
export const Dunkel = { args: { kind: 'FaqItem', theme: 'dark' } };
