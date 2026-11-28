import "server-only";
import { getServerSession, type NextAuthOptions } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { findUser } from "@/lib/repository";
import { checkRate } from "@/lib/rate-limit";

const secret = process.env.NEXTAUTH_SECRET || (process.env.SELFORA_MODE === "production" ? undefined : "selfora-local-demo-session-secret");
export const authOptions: NextAuthOptions = {
  secret,
  session: { strategy:"jwt" },
  pages: { signIn:"/login" },
  providers: [
    Credentials({
      name:"Email and password",
      credentials:{ email:{label:"Email",type:"email"},password:{label:"Password",type:"password"} },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase();
        if (!email || !credentials?.password || Buffer.byteLength(credentials.password) > 72 || !await checkRate("login:" + email, 12)) return null;
        const user = await findUser(email);
        if (!user || !await compare(credentials.password,user.password)) return null;
        return { id:user.id, name:user.name, email:user.email };
      },
    }),
  ],
};
export async function currentUser() {
  const session = await getServerSession(authOptions);
  return session?.user?.email ? findUser(session.user.email) : null;
}
