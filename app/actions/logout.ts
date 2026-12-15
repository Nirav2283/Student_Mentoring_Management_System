"use server"
import { cookies } from "next/headers";
import { prisma } from "../lib/prisma";
import { hashToken } from "../lib/schemaCodes";
import { redirect } from "next/navigation";

export async function Logout() {
    const cookiestore = cookies()
    const token = (await cookiestore).get("session")?.value
    if(token){
        await prisma.userSessions.updateMany({
            where:{ TokenHash: hashToken(token), RevokedAt: null },
            data: { RevokedAt: new Date() },
        })
    }

    (await cookiestore).delete("session")

    redirect('/login')
}