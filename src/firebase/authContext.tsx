import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  getLazyGoogleProvider,
  authPersistenceReady,
  buildFirestoreErrorInfo,
  handleFirestoreError,
  OperationType,
} from './config';
import {
  UserRole,
  WorkflowUser,
  CompanyEntity,
  CompanyInvite,
  UserSettings,
  DEFAULT_USER_SETTINGS,
  DEFAULT_DEPARTMENTS,
  getAvatarColorForUser,
} from '../types/flowTask';
import { toMillis } from '../utils/taskCalculations';

export interface CreateCompanyInput {
  companyName: string;
  tagline?: string;
  inviteCode: string;
  ownerName: string;
  departments: { name: string; colorHex: string }[];
  roleInvites?: { code: string; role: 'manager' | 'employee'; department: string }[];
}

export interface ValidatedInviteResult {
  invite: CompanyInvite;
  departments: string[];
}

interface AuthContextType {
  user: User | null;
  currentUserProfile: WorkflowUser | null;
  activeCompany: CompanyEntity | null;
  loading: boolean;
  profileLoading: boolean;
  needsProfileSetup: boolean;
  needsCompanyOnboarding: boolean;
  isAccountDeactivated: boolean;
  authError: string | null;
  clearError: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, pass: string) => Promise<void>;
  signUpWithEmail: (
    email: string,
    pass: string,
    displayName?: string
  ) => Promise<void>;
  createCompanyWorkspace: (input: CreateCompanyInput) => Promise<void>;
  validateInviteCode: (code: string) => Promise<ValidatedInviteResult>;
  joinCompanyWorkspace: (input: {
    inviteCode: string;
    name: string;
    department: string;
  }) => Promise<void>;
  createCompanyInvite: (input: {
    role: 'manager' | 'employee';
    department?: string | null;
  }) => Promise<CompanyInvite>;
  createUserProfile: (data: {
    name: string;
    department: string;
    role: UserRole;
  }) => Promise<void>;
  updateMyProfile: (data: {
    name: string;
    jobTitle?: string;
    avatarColorHex?: string;
  }) => Promise<void>;
  updateMySettings: (settings: UserSettings) => Promise<void>;
  sendPasswordReset: () => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function mergeUserSettings(raw?: Partial<UserSettings> | null): UserSettings {
  return {
    notifyNewAssignment:
      typeof raw?.notifyNewAssignment === 'boolean'
        ? raw.notifyNewAssignment
        : DEFAULT_USER_SETTINGS.notifyNewAssignment,
    notifyOverdue:
      typeof raw?.notifyOverdue === 'boolean'
        ? raw.notifyOverdue
        : DEFAULT_USER_SETTINGS.notifyOverdue,
    notifyReviewApproval:
      typeof raw?.notifyReviewApproval === 'boolean'
        ? raw.notifyReviewApproval
        : DEFAULT_USER_SETTINGS.notifyReviewApproval,
    tableDensity:
      raw?.tableDensity === 'compact' || raw?.tableDensity === 'comfortable'
        ? raw.tableDensity
        : DEFAULT_USER_SETTINGS.tableDensity,
    defaultView:
      raw?.defaultView === 'list' || raw?.defaultView === 'kanban'
        ? raw.defaultView
        : DEFAULT_USER_SETTINGS.defaultView,
    theme: raw?.theme === 'dark' ? 'dark' : 'light',
  };
}

export function generateInviteCode(prefix = 'FLOW'): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
}

function makeSlugId(prefix: string, name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}_${slug || 'item'}_${rand}`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [currentUserProfile, setCurrentUserProfile] = useState<WorkflowUser | null>(null);
  const [activeCompany, setActiveCompany] = useState<CompanyEntity | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [needsProfileSetup, setNeedsProfileSetup] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Listen to Firebase Auth session (persisted via browserLocalPersistence)
  useEffect(() => {
    let mounted = true;
    let unsubscribeAuth: (() => void) | undefined;

    authPersistenceReady.finally(() => {
      if (!mounted) return;
      unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
        setUser(firebaseUser);
        if (!firebaseUser) {
          setCurrentUserProfile(null);
          setActiveCompany(null);
          setNeedsProfileSetup(false);
          setProfileLoading(false);
        }
        setLoading(false);
      });
    });

    return () => {
      mounted = false;
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, []);

  // Listen to /users/{uid} document in real time
  useEffect(() => {
    if (!user) {
      setCurrentUserProfile(null);
      setActiveCompany(null);
      setNeedsProfileSetup(false);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);
    const userDocRef = doc(db, 'users', user.uid);
    const userPath = `users/${user.uid}`;

    const unsubscribeProfile = onSnapshot(
      userDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const normalizedRole: UserRole =
            data.role === 'ceo' || data.role === 'manager' || data.role === 'employee'
              ? data.role
              : 'employee';

          const uid = data.uid || user.uid;
          setCurrentUserProfile({
            uid,
            name: data.name || user.displayName || user.email?.split('@')[0] || 'Team Member',
            email: data.email || user.email || '',
            role: normalizedRole,
            department: data.department || 'Executive',
            companyId: typeof data.companyId === 'string' && data.companyId ? data.companyId : null,
            companyName: typeof data.companyName === 'string' ? data.companyName : null,
            jobTitle: typeof data.jobTitle === 'string' ? data.jobTitle : '',
            avatarColorHex:
              typeof data.avatarColorHex === 'string' && data.avatarColorHex
                ? data.avatarColorHex
                : getAvatarColorForUser(uid),
            isActive: data.isActive !== false,
            settings: mergeUserSettings(data.settings),
            createdAt: data.createdAt,
            createdAtMillis: toMillis(data.createdAt) ?? Date.now(),
          });
          setNeedsProfileSetup(false);
          setProfileLoading(false);
        } else {
          setCurrentUserProfile(null);
          setNeedsProfileSetup(true);
          setProfileLoading(false);
        }
      },
      (err) => {
        console.error(
          'User profile snapshot error:',
          JSON.stringify(buildFirestoreErrorInfo(err, OperationType.GET, userPath))
        );
        setAuthError(err.message);
        setProfileLoading(false);
      }
    );

    return () => unsubscribeProfile();
  }, [user]);

  // Listen to active company document when companyId is set
  useEffect(() => {
    const companyId = currentUserProfile?.companyId;
    if (!user || !companyId) {
      setActiveCompany(null);
      return;
    }

    const companyRef = doc(db, 'companies', companyId);
    const unsubscribeCompany = onSnapshot(
      companyRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setActiveCompany({
            id: data.id || companyId,
            name: data.name || currentUserProfile.companyName || 'Company Workspace',
            tagline: typeof data.tagline === 'string' ? data.tagline : '',
            inviteCode: data.inviteCode || '',
            ownerId: data.ownerId || '',
            createdAt: data.createdAt,
            createdAtMillis: toMillis(data.createdAt) ?? Date.now(),
          });
        } else {
          setActiveCompany(null);
        }
      },
      (err) => {
        console.warn('Company snapshot warning:', err.message);
      }
    );

    return () => unsubscribeCompany();
  }, [user, currentUserProfile?.companyId, currentUserProfile?.companyName]);

  const clearError = useCallback(() => setAuthError(null), []);

  // Lazy-load GoogleAuthProvider + signInWithPopup only on user action
  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    await authPersistenceReady;
    try {
      const [{ signInWithPopup }, provider] = await Promise.all([
        import('firebase/auth'),
        getLazyGoogleProvider(),
      ]);
      await signInWithPopup(auth, provider);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, pass: string) => {
    setAuthError(null);
    await authPersistenceReady;
    try {
      await signInWithEmailAndPassword(auth, email, pass);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Email sign-in failed';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const signUpWithEmail = useCallback(
    async (email: string, pass: string, displayName?: string) => {
      setAuthError(null);
      await authPersistenceReady;
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, pass);
        const cleanName = displayName?.trim() || email.split('@')[0] || 'Team Member';
        if (cred.user) {
          await updateProfile(cred.user, { displayName: cleanName });
          if (!cred.user.emailVerified) {
            try {
              await sendEmailVerification(cred.user);
            } catch (verErr) {
              console.warn('Could not send verification email automatically:', verErr);
            }
          }
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Registration failed';
        setAuthError(msg);
        throw err;
      }
    },
    []
  );

  // Option A — Create a New Company (CEO Role)
  const createCompanyWorkspace = useCallback(async (input: CreateCompanyInput) => {
    if (!auth.currentUser) {
      throw new Error('You must be signed in to create a company.');
    }
    const fbUser = auth.currentUser;
    const cleanCompany = input.companyName.trim().slice(0, 120);
    if (!cleanCompany) throw new Error('Company name is required.');

    const cleanInviteCode = input.inviteCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanInviteCode) throw new Error('Invite code is required.');

    const cleanOwnerName =
      input.ownerName.trim().slice(0, 120) || fbUser.displayName || 'Workspace Owner';
    const companyId = makeSlugId('comp', cleanCompany);
    const depts =
      input.departments.length > 0
        ? input.departments
        : [{ name: 'Executive', colorHex: '#6366F1' }];
    const deptNames = depts.map((d) => d.name);
    const primaryDept = deptNames.includes('Executive') ? 'Executive' : deptNames[0];

    try {
      // 1. Create company document
      await setDoc(doc(db, 'companies', companyId), {
        id: companyId,
        name: cleanCompany,
        tagline: (input.tagline || '').trim().slice(0, 180),
        inviteCode: cleanInviteCode,
        ownerId: fbUser.uid,
        departments: deptNames,
        createdAt: serverTimestamp(),
      });

      // 2. Create primary company invite code
      await setDoc(doc(db, 'invites', cleanInviteCode), {
        code: cleanInviteCode,
        companyId,
        companyName: cleanCompany,
        role: 'employee',
        department: null,
        departments: deptNames,
        createdBy: fbUser.uid,
        isActive: true,
        createdAt: serverTimestamp(),
      });

      // 3. Create any role-specific invite links generated in wizard
      if (input.roleInvites && input.roleInvites.length > 0) {
        await Promise.all(
          input.roleInvites.map((inv) => {
            const safeCode = inv.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
            if (!safeCode) return Promise.resolve();
            return setDoc(doc(db, 'invites', safeCode), {
              code: safeCode,
              companyId,
              companyName: cleanCompany,
              role: inv.role,
              department: inv.department || null,
              departments: deptNames,
              createdBy: fbUser.uid,
              isActive: true,
              createdAt: serverTimestamp(),
            });
          })
        );
      }

      // 4. Create selected departments under companies/{companyId}/departments
      await Promise.all(
        depts.map((dept) => {
          const deptId = makeSlugId('dept', dept.name);
          return setDoc(doc(db, 'companies', companyId, 'departments', deptId), {
            id: deptId,
            name: dept.name.trim().slice(0, 100),
            colorHex: dept.colorHex || '#6366F1',
            createdAt: serverTimestamp(),
          });
        })
      );

      // 5. Save creator as CEO in companies/{companyId}/members/{uid}
      const memberPayload = {
        uid: fbUser.uid,
        name: cleanOwnerName,
        email: fbUser.email || '',
        role: 'ceo' as UserRole,
        department: primaryDept,
        companyId,
        companyName: cleanCompany,
        jobTitle: 'CEO / Founder',
        isActive: true,
        avatarColorHex: getAvatarColorForUser(fbUser.uid),
        settings: DEFAULT_USER_SETTINGS,
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'companies', companyId, 'members', fbUser.uid), memberPayload);

      // 6. Link companyId + role on users/{uid}
      await setDoc(doc(db, 'users', fbUser.uid), memberPayload);

      if (fbUser.displayName !== cleanOwnerName) {
        await updateProfile(fbUser, { displayName: cleanOwnerName });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `companies/${companyId}`);
    }
  }, []);

  // Option B — Validate Invite Code
  const validateInviteCode = useCallback(
    async (rawCode: string): Promise<ValidatedInviteResult> => {
      const cleanCode = rawCode.trim().toUpperCase();
      if (!cleanCode) {
        throw new Error('Please enter a workspace invite code.');
      }
      const snap = await getDoc(doc(db, 'invites', cleanCode));
      if (!snap.exists()) {
        throw new Error(`No workspace found for invite code "${cleanCode}".`);
      }
      const data = snap.data();
      if (data.isActive === false) {
        throw new Error('This invite code has been deactivated.');
      }
      const departments = Array.isArray(data.departments) && data.departments.length > 0
        ? (data.departments as string[])
        : DEFAULT_DEPARTMENTS;

      return {
        invite: {
          code: data.code || cleanCode,
          companyId: data.companyId,
          companyName: data.companyName || 'Company Workspace',
          role: data.role === 'manager' ? 'manager' : 'employee',
          department: typeof data.department === 'string' && data.department ? data.department : null,
          createdBy: data.createdBy || '',
          isActive: data.isActive !== false,
          createdAt: data.createdAt,
        },
        departments,
      };
    },
    []
  );

  // Option B — Join Existing Company
  const joinCompanyWorkspace = useCallback(
    async (input: { inviteCode: string; name: string; department: string }) => {
      if (!auth.currentUser) {
        throw new Error('You must be signed in to join a company.');
      }
      const fbUser = auth.currentUser;
      const { invite } = await validateInviteCode(input.inviteCode);
      const cleanName =
        input.name.trim().slice(0, 120) || fbUser.displayName || 'Team Member';
      const targetDept = (invite.department || input.department || 'Engineering').slice(0, 100);
      const targetRole: UserRole = invite.role === 'manager' ? 'manager' : 'employee';

      const memberPayload = {
        uid: fbUser.uid,
        name: cleanName,
        email: fbUser.email || '',
        role: targetRole,
        department: targetDept,
        companyId: invite.companyId,
        companyName: invite.companyName,
        inviteCode: invite.code,
        isActive: true,
        avatarColorHex: getAvatarColorForUser(fbUser.uid),
        settings: DEFAULT_USER_SETTINGS,
        createdAt: serverTimestamp(),
      };

      try {
        await setDoc(
          doc(db, 'companies', invite.companyId, 'members', fbUser.uid),
          memberPayload
        );
        await setDoc(doc(db, 'users', fbUser.uid), memberPayload);

        if (fbUser.displayName !== cleanName) {
          await updateProfile(fbUser, { displayName: cleanName });
        }
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `companies/${invite.companyId}/members/${fbUser.uid}`
        );
      }
    },
    [validateInviteCode]
  );

  // CEO helper to generate additional role-specific invites from Settings
  const createCompanyInvite = useCallback(
    async (input: { role: 'manager' | 'employee'; department?: string | null }): Promise<CompanyInvite> => {
      if (!auth.currentUser || !currentUserProfile?.companyId) {
        throw new Error('Must be signed in to an active company.');
      }
      const companyId = currentUserProfile.companyId;
      const companyName = activeCompany?.name || currentUserProfile.companyName || 'Company';
      const prefix = input.role === 'manager' ? 'MGR' : 'TEAM';
      const code = generateInviteCode(prefix);

      const payload: CompanyInvite = {
        code,
        companyId,
        companyName,
        role: input.role,
        department: input.department || null,
        createdBy: auth.currentUser.uid,
        isActive: true,
      };

      await setDoc(doc(db, 'invites', code), {
        ...payload,
        departments: DEFAULT_DEPARTMENTS,
        createdAt: serverTimestamp(),
      });

      return payload;
    },
    [currentUserProfile?.companyId, currentUserProfile?.companyName, activeCompany?.name]
  );

  const createUserProfile = useCallback(
    async (data: { name: string; department: string; role: UserRole }) => {
      if (!auth.currentUser) {
        throw new Error('You must be signed in to create a profile.');
      }
      const fbUser = auth.currentUser;
      const userPath = `users/${fbUser.uid}`;
      const payload = {
        uid: fbUser.uid,
        name: data.name.trim().slice(0, 120) || fbUser.displayName || 'Team Member',
        email: fbUser.email || '',
        role: 'employee' as UserRole,
        department: data.department.trim().slice(0, 100) || 'Engineering',
        isActive: true,
        avatarColorHex: getAvatarColorForUser(fbUser.uid),
        settings: DEFAULT_USER_SETTINGS,
        createdAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'users', fbUser.uid), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, userPath);
      }
    },
    []
  );

  const updateMyProfile = useCallback(
    async (data: { name: string; jobTitle?: string; avatarColorHex?: string }) => {
      if (!auth.currentUser) {
        throw new Error('Sign in to update your profile.');
      }
      const fbUser = auth.currentUser;
      const userPath = `users/${fbUser.uid}`;
      const cleanName = data.name.trim().slice(0, 120);
      if (!cleanName) {
        throw new Error('Display name cannot be empty.');
      }
      const payload: Record<string, string> = {
        name: cleanName,
      };
      if (data.jobTitle !== undefined) {
        payload.jobTitle = data.jobTitle.trim().slice(0, 120);
      }
      if (data.avatarColorHex !== undefined) {
        payload.avatarColorHex = data.avatarColorHex.trim().slice(0, 20);
      }
      try {
        await updateDoc(doc(db, 'users', fbUser.uid), payload);
        if (currentUserProfile?.companyId) {
          await updateDoc(
            doc(db, 'companies', currentUserProfile.companyId, 'members', fbUser.uid),
            payload
          );
        }
        if (fbUser.displayName !== cleanName) {
          await updateProfile(fbUser, { displayName: cleanName });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, userPath);
      }
    },
    [currentUserProfile?.companyId]
  );

  const updateMySettings = useCallback(
    async (settings: UserSettings) => {
      if (!auth.currentUser) {
        throw new Error('Sign in to save workspace preferences.');
      }
      const fbUser = auth.currentUser;
      const userPath = `users/${fbUser.uid}`;
      const merged = mergeUserSettings(settings);
      try {
        await updateDoc(doc(db, 'users', fbUser.uid), { settings: merged });
        if (currentUserProfile?.companyId) {
          await updateDoc(
            doc(db, 'companies', currentUserProfile.companyId, 'members', fbUser.uid),
            { settings: merged }
          );
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, userPath);
      }
    },
    [currentUserProfile?.companyId]
  );

  const sendPasswordReset = useCallback(async () => {
    const email = auth.currentUser?.email;
    if (!email) {
      throw new Error('No email address is linked to this account.');
    }
    await sendPasswordResetEmail(auth, email);
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshAuthUser = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const refreshed = auth.currentUser;
    setUser({ ...refreshed } as User);
    return refreshed.emailVerified;
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    setCurrentUserProfile(null);
    setActiveCompany(null);
    setNeedsProfileSetup(false);
    await signOut(auth);
  }, []);

  const isAccountDeactivated = Boolean(
    currentUserProfile && currentUserProfile.isActive === false
  );

  const needsCompanyOnboarding = Boolean(
    user &&
      !profileLoading &&
      user.emailVerified &&
      (!currentUserProfile || !currentUserProfile.companyId)
  );

  const value = useMemo(
    () => ({
      user,
      currentUserProfile,
      activeCompany,
      loading,
      profileLoading,
      needsProfileSetup,
      needsCompanyOnboarding,
      isAccountDeactivated,
      authError,
      clearError,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      createCompanyWorkspace,
      validateInviteCode,
      joinCompanyWorkspace,
      createCompanyInvite,
      createUserProfile,
      updateMyProfile,
      updateMySettings,
      sendPasswordReset,
      resendVerificationEmail,
      refreshAuthUser,
      logout,
    }),
    [
      user,
      currentUserProfile,
      activeCompany,
      loading,
      profileLoading,
      needsProfileSetup,
      needsCompanyOnboarding,
      isAccountDeactivated,
      authError,
      clearError,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      createCompanyWorkspace,
      validateInviteCode,
      joinCompanyWorkspace,
      createCompanyInvite,
      createUserProfile,
      updateMyProfile,
      updateMySettings,
      sendPasswordReset,
      resendVerificationEmail,
      refreshAuthUser,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
