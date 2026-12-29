import WebsiteGallery from '../../components/WebsiteGallery.astro';
export default { title: 'Website/Moleküle', component: WebsiteGallery };
export const FaqItem = { args: { kind: 'FaqItem' } };
export const FaqItemDunkel = { args: { kind: 'FaqItem', theme: 'dark' } };
export const StepCard = { args: { kind: 'StepCard' } };
export const FeatureCard = { args: { kind: 'FeatureCard' } };
export const ServiceCard = { args: { kind: 'ServiceCard' } };
export const SpeechBubble = { args: { kind: 'SpeechBubble' } };
