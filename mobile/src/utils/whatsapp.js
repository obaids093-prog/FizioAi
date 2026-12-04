export const DEFAULT_WHATSAPP_TEMPLATE =
  'Assalam-o-Alaikum {patient_name}, your FizioAI physiotherapy home-care plan is ready:\n{url}\nPrecautions: {precautions}';

export function formatWhatsAppMessage(template, patientName, shareUrl, precautions) {
  const raw = (template || '').trim() || DEFAULT_WHATSAPP_TEMPLATE;
  return raw
    .replaceAll('{patient_name}', patientName || 'Patient')
    .replaceAll('{url}', shareUrl || '')
    .replaceAll('{precautions}', precautions || 'Stop immediately if pain increases.');
}
