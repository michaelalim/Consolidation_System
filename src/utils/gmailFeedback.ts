import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const FEEDBACK_RECIPIENT_EMAIL = 'alim.michaeljasonp@gmail.com';

const SCOPES = ['https://www.googleapis.com/auth/gmail.send'];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));

// Keep OAuth access token strictly in memory (never localStorage/sessionStorage).
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initGmailAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const googleSignInForGmail = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain permission to send mail with Google.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getGmailAccessToken = (): string | null => cachedAccessToken;

export const getCurrentGmailUser = (): User | null => auth.currentUser;

export const signOutGmail = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  return bytesToBase64(bytes)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function encodeMimeSubject(subject: string): string {
  const bytes = new TextEncoder().encode(subject);
  return `=?UTF-8?B?${bytesToBase64(bytes)}?=`;
}

export interface SendFeedbackEmailParams {
  senderName: string;
  category: string;
  officeContext: string;
  statementContext: string;
  subject: string;
  message: string;
}

export async function sendFeedbackEmailViaGmail(
  params: SendFeedbackEmailParams
): Promise<{ messageId: string }> {
  const token = cachedAccessToken;
  if (!token) {
    throw new Error('Please sign in with Google first to send your feedback email.');
  }

  const emailSubject = `[DepEd RO6 FS Feedback] [${params.category}] ${params.subject}`;
  const bodyLines = [
    'DepEd Region VI Financial Statement System — User Feedback',
    '==========================================================',
    '',
    `Category: ${params.category}`,
    `Subject: ${params.subject}`,
    `From: ${params.senderName}`,
    `Workspace Context: ${params.officeContext}`,
    `Report: ${params.statementContext}`,
    `Submitted At: ${new Date().toLocaleString('en-PH')}`,
    '',
    'Message:',
    '--------',
    params.message,
  ];

  const mimeMessage = [
    `To: ${FEEDBACK_RECIPIENT_EMAIL}`,
    `Subject: ${encodeMimeSubject(emailSubject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    bodyLines.join('\r\n'),
  ].join('\r\n');

  const raw = encodeBase64UrlUtf8(mimeMessage);

  const response = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    }
  );

  if (!response.ok) {
    if (response.status === 401) {
      cachedAccessToken = null;
      throw new Error('Your Google session expired. Please sign in again and retry sending.');
    }
    let detail = `Failed to send email (${response.status}).`;
    try {
      const errJson = await response.json();
      if (errJson?.error?.message) {
        detail = errJson.error.message;
      }
    } catch {
      // Ignore parse error
    }
    throw new Error(detail);
  }

  const data = await response.json();
  return { messageId: data.id || 'sent' };
}
