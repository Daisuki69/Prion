export type GabSectionId =
  | 'camera'
  | 'messages'
  | 'phishing'
  | 'ily'
  | 'osint'
  | 'buyer'
  | 'ai'
  | 'workbench'
  | 'payroll';

export interface BuyerMsg {
  id: string;
  sender: 'buyer' | 'gab' | 'system';
  text: string;
  time: string;
}
