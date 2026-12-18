// Configure only information intended for public display. Verify the QR and
// receiving details together before enabling the bank transfer option.
export type BankTransfer = { qrImage: string; bank: string; accountHolder: string; accountNumber: string }
export type AppConfig = { repositoryUrl: string | null; bankTransfer: BankTransfer | null }

export const appConfig: AppConfig = {
  repositoryUrl: 'https://github.com/tuanmhoang/annual-expense-planner',
  bankTransfer: {
    qrImage: '/support-qr-crop.png',
    bank: 'Techcombank',
    accountHolder: 'HOANG MINH TUAN',
    accountNumber: '15071218122668',
  },
}
