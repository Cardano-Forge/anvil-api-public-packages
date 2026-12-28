export interface Cipher {
  decrypt(encrypted: string): string;
  encrypt(decrypted: string): string;
}
