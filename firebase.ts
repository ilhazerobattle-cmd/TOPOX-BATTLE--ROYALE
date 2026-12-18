// Build leve para navegador/APK: autenticação e painel administrativo Firebase
// ficam desativados. O jogo continua usando os recursos locais do navegador.
export interface User {
  email?: string | null;
  emailVerified?: boolean;
  uid?: string;
  getIdToken?: () => Promise<string>;
}
export const OWNER_EMAIL = '';
export const auth = { currentUser: null as User | null };
export enum OperationType { CREATE='create', UPDATE='update', DELETE='delete', LIST='list', GET='get', WRITE='write' }
export function isVerifiedOwnerUser(_user: User | null): boolean { return false; }
export function onAuthStateChanged(_auth: unknown, callback: (user: User | null) => void): () => void {
  callback(null);
  return () => {};
}
export async function signInOwnerWithGoogle(): Promise<User> {
  throw new Error('Login administrativo indisponível nesta versão leve.');
}
export async function signOutOwner(): Promise<void> {}
export function handleFirestoreError(error: unknown): never { throw error; }
export const collection = (..._args: unknown[]) => ({ });
export const deleteDoc = async (..._args: unknown[]) => {};
export const doc = (..._args: unknown[]) => ({ });
export const onSnapshot = (..._args: unknown[]) => () => {};
export const orderBy = (..._args: unknown[]) => ({ });
export const query = (..._args: unknown[]) => ({ });
export const serverTimestamp = () => new Date();
export const setDoc = async (..._args: unknown[]) => {};
export const where = (..._args: unknown[]) => ({ });
export type Timestamp = unknown;
