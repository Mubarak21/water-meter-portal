export const CUSTOMER_NAMES = [
    'Amina Juma', 'Baraka Mushi', 'Catherine Mwakyusa', 'Daudi Kimaro',
    'Esther Mollel', 'Frank Massawe', 'Grace Lyimo', 'Hassan Mrema',
    'Irene Kessy', 'Joseph Temba', 'Khadija Salim', 'Lucas Mwanga',
    'Mariam Shayo', 'Nuru Abdallah', 'Omar Kombo', 'Pendo Mtui',
    'Qadir Hamisi', 'Rehema Swai', 'Salum Bakari', 'Tumaini Urio',
    'Upendo Kileo', 'Vicky Nnko', 'Wilfred Minja', 'Zawadi Mbwambo',
  ];
  
  // The four scenarios the assignment requires. Serial numbers are WM-0001 and up.
  export const SCENARIOS = {
    leaking: ['WM-0003', 'WM-0011'],
    offline: 'WM-0007',
    lowBalance: 'WM-0015',
  } as const;
  
  // How the offline meter behaves: its last reading is this many hours old.
  export const OFFLINE_METER_LAST_READING_HOURS_AGO = 30;
  
  // The balance the low-balance meter should end up with (the limit is 5,000).
  export const LOW_BALANCE_TARGET_TZS = 2500;