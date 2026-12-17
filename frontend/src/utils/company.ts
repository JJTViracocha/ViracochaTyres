export const COMPANY = {
  name: 'ViracochaTyres',
  slogan: 'LA FUERZA DETRÁS DE CADA KILÓMETRO',
  logo: '/logo/viracocha-logo.jpg',
  whatsapp: '59177278566',
  whatsappLabel: '+591 77278566',
  phone: '+591 77278566',
  email: 'viracochatyres@gmail.com',
  address: 'Bolivia',
  hours: '',
};
export const waLink = (text: string) => `https://wa.me/${COMPANY.whatsapp}?text=${encodeURIComponent(text)}`;
