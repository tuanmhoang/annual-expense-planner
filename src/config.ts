// Configure only information intended for public display. Verify the QR and
// receiving details together before enabling the bank transfer option.
export type BankTransfer = { qrImage: string; bank: string; accountHolder: string; accountNumber: string }
export type AppConfig = { publicRepositoryUrl: string | null; bankTransfer: BankTransfer | null }

export const appConfig: AppConfig = {
  publicRepositoryUrl: null,
  bankTransfer: null,
}
