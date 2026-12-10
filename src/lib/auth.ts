import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { prisma } from "./db";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 14 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Email and password",
      credentials: { email: { label: "Email", type: "email" }, password: { label: "Password", type: "password" } },
      async authorize(creds) {
        const email = creds?.email?.trim().toLowerCase();
        if (!email || !creds?.password) return null;
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return null;
        if (!(await bcrypt.compare(creds.password, user.passwordHash))) return null;
        return { id: user.id, email: user.email, name: user.name, role: user.role } as never;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) { token.role = (user as { role?: string }).role; token.uid = user.id; }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as { role?: string }).role = token.role as string;
        (session.user as { id?: string }).id = token.uid as string;
      }
      return session;
    },
  },
};

export interface SessionUser { id: string; email: string; name: string; role: "ADMIN" | "EDITOR" }

export async function requireUser(admin = false): Promise<{ user: SessionUser } | { error: NextResponse }> {
  const s = await getServerSession(authOptions);
  const u = s?.user as (SessionUser | undefined);
  if (!u?.email) return { error: NextResponse.json({ error: "Not signed in" }, { status: 401 }) };
  if (admin && u.role !== "ADMIN") return { error: NextResponse.json({ error: "Admin only" }, { status: 403 }) };
  return { user: u };
}
