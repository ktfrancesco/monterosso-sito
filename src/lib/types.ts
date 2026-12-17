export type Lang = 'it' | 'en'

export interface Product {
  id: number; code: string; ean: string; name: string; description: string; fmt: string; unit: string
  brand: string; category: string; categoryEn: string
  isNew: boolean; isPartner: boolean; abv: string; shelfLife: string; pallet: string; source: string; image: string
}
/** Prezzo già calcolato per l'utente corrente (sconto cliente incluso). */
export interface Price { list: number; final: number; onPromo: boolean; promoEnd: string | null }

export interface Company {
  name: string; legalName?: string; tagline: string; tagline_en?: string; story: string; story_en?: string
  phone: string; email: string; address: string; hours: string; hours_en?: string; directions: string; directions_en?: string
  footerNote?: string; footerNote_en?: string; terms?: string; terms_en?: string; privacy?: string; privacy_en?: string; cookies?: string; cookies_en?: string
  partnerName: string; partnerText: string; partnerText_en?: string; partnerStory: string; partnerStory_en?: string
  partnerSite?: string; partnerEmail?: string; partnerPhone?: string; partnerAddress?: string
}
/** Tema del sito: colore principale e secondario + modalità chiaro/scuro. */
export interface Theme { preset: string; brand: string; gold: string; mode: 'auto' | 'light' | 'dark' }
/** Aspetto dei PDF (catalogo e locandina). */
export interface PdfSettings { colors: 'sito' | 'classico' | 'bn'; font: 'times' | 'helvetica'; header: 'pieno' | 'chiaro'; border: boolean; showFmt: boolean; contacts: boolean; toc: boolean }
export interface Catalog { products: Product[]; company: Company; pricesPublic: boolean; theme: Theme; pdf: PdfSettings }

export type CustomerStatus = 'pending' | 'approved' | 'rejected'
export interface Profile { id: string; email: string; company: string; vat: string; phone: string; role: 'admin' | 'customer'; status: CustomerStatus; discountPct: number }
export interface RegisterInput { email: string; password: string; company: string; vat: string; phone: string }
export interface OrderLine { productId: number; qty: number }

/** Unico punto di accesso ai dati: la modalità demo (JSON statici) e Supabase lo implementano entrambi. */
export interface DataSource {
  readonly mode: 'demo' | 'supabase'
  loadCatalog(): Promise<Catalog>
  loadPrices(): Promise<Record<number, Price>>
  getProfile(): Promise<Profile | null>
  onAuthChange(cb: () => void): () => void
  signIn(email: string, password: string): Promise<void>
  signUp(input: RegisterInput): Promise<{ needsConfirm: boolean }>
  signOut(): Promise<void>
  changePassword(password: string): Promise<void>
  /** invia l'email per reimpostare la password (la risposta non rivela se l'indirizzo esiste) */
  resetPassword(email: string): Promise<void>
  submitOrder(lines: OrderLine[], note: string): Promise<{ number: number | string }>
  myOrders(): Promise<AdminOrder[]>
  readonly admin: AdminSource
}

/* ───────── Amministrazione ───────── */
export interface AdminProduct {
  id: number | null; code: string; ean: string; name: string; description: string; fmt: string; unit: string
  brand: string; category: string; isNew: boolean; isPartner: boolean; abv: string; shelfLife: string; pallet: string; source: string
  image: string; active: boolean; price: number | null; promoPrice: number | null; promoEnd: string | null
}
export interface AdminBrand { name: string; visible: boolean; count: number }
export interface AdminCategory { name: string; nameEn: string; visible: boolean; count: number }
export interface AdminOrderItem { name: string; brand: string; code: string; fmt: string; qty: number; price: number }
export interface AdminOrder { id: number; number: number; company: string; vat: string; email: string; phone: string; note: string; status: 'new' | 'done'; total: number; createdAt: string; items: AdminOrderItem[] }
export interface AdminSource {
  listProducts(): Promise<AdminProduct[]>
  saveProduct(p: AdminProduct): Promise<void>
  deleteProduct(id: number): Promise<void>
  deleteProducts(ids: number[]): Promise<void>
  listBrands(): Promise<AdminBrand[]>
  saveBrand(oldName: string | null, name: string, visible: boolean): Promise<void>
  deleteBrand(name: string): Promise<void>
  listCategories(): Promise<AdminCategory[]>
  saveCategory(oldName: string | null, name: string, nameEn: string, visible: boolean): Promise<void>
  deleteCategory(name: string): Promise<void>
  listClients(): Promise<Profile[]>
  updateClient(id: string, patch: { status: CustomerStatus; discountPct: number }): Promise<void>
  listOrders(): Promise<AdminOrder[]>
  setOrderStatus(id: number, status: 'new' | 'done'): Promise<void>
  /** carica una foto prodotto e restituisce il valore da salvare in `image` */
  uploadImage(file: Blob, baseName: string): Promise<string>
  setClientPassword(id: string, password: string): Promise<void>
  getCompany(): Promise<Company>
  getLook(): Promise<{ theme: Theme; pdf: PdfSettings }>
  saveLook(theme: Theme, pdf: PdfSettings): Promise<void>
  saveCompany(c: Company): Promise<void>
}
