export const DEFAULT_WHATSAPP_TEMPLATE =
  'Assalam-o-Alaikum {patient_name}, here is your FizioAI home exercise plan:\n\n{url}\n\nNote: {precautions}';

export function formatWhatsAppMessage(template, patientName, shareUrl, precautions) {
  const normalized = (template || '')
    .replaceAll('\\n', '\n')
    .trim();
  const raw = normalized || DEFAULT_WHATSAPP_TEMPLATE;
  const spacedUrl = shareUrl ? `\n${shareUrl}\n` : '';
  return raw
    .replaceAll('{patient_name}', patientName || 'Patient')
    .replaceAll('{url}', spacedUrl)
    .replaceAll('{precautions}', precautions || 'Stop immediately if pain increases.')
    .replaceAll(/\n{3,}/g, '\n\n')
    .trim();
}
