"use server"
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/appwrite";
import { appwriteConfig } from "@/lib/appwrite/config";
import { Query,ID } from "node-appwrite";
import { parseStringify } from "@/lib/utils";


const handleError = (error : unknown, message : string) => {
    console.log(error, message);
    throw error;
}


const getUserByEmail = async(email: string)=>{
    const {databases} = await createAdminClient();

    const result = await databases.listDocuments(
        appwriteConfig.databaseId as string,
        appwriteConfig.usersCollectionId as string,
        [Query.equal("email", [email])] //This is the main query which finds the existing user by email in the users collection of the appwrite database
    )

    return result.total > 0 ? result.documents[0] : null
}

export const sendEmailOTP = async({email}: {email: string})=>{
    const {account} = await createAdminClient();

    try{
        const token = await account.createEmailToken({userId: ID.unique(), email})

        //tokenId is needed later to verify the code. Never return token.secret, that is the code itself
        return {accountId: token.userId, tokenId: token.$id};
    }catch(err){
        return handleError(err, "Error sending email OTP")
    }
}

export const createAccount = async({fullName, email} : {fullName: string, email: string})=>{
    const existingUser = await getUserByEmail(email);

    const {accountId, tokenId} = await sendEmailOTP({email});

    if(!existingUser){
        const {databases} = await createAdminClient();

        await databases.createDocument(
            appwriteConfig.databaseId as string,
            appwriteConfig.usersCollectionId as string,
            ID.unique(),
            {
                fullName,
                email,
                avatar : "https://www.magnific.com/free-photos-vectors/avatar",
                accountId
            }
        )
    }

    return parseStringify({accountId, tokenId})

}

//Checks the code the user typed. If it is correct, the user is logged in by saving the session in a cookie
export const verifyOTP = async({tokenId, password} : {tokenId: string, password: string})=>{
    const {account} = await createAdminClient();

    try{
        const session = await account.createSession({tokenId, secret: password});// we send the tokenId and the code the user typed to appwrite, if it is correct, appwrite will return a session object which we can use to log the user in else it will throw an error

        (await cookies()).set("appwrite-session", session.secret, {
            path: "/",
            httpOnly: true,
            sameSite: "strict",
            secure: process.env.NODE_ENV === "production", //localhost does not use https
            expires: new Date(session.expire)
        })
        return parseStringify({sessionId : session.$id})
    }catch(err){
        handleError(err, "Error verifying OTP")
    }
}
