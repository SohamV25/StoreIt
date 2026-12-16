"use server"
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient, createSessionclient } from "@/lib/appwrite";
import { appwriteConfig } from "@/lib/appwrite/config";
import { Query,ID } from "node-appwrite";
import { parseStringify } from "@/lib/utils";
import { avatarPlaceholderUrl } from "@/constants";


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
                avatar : avatarPlaceholderUrl,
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
        //This is the actual function which will verify the otp. if it is not correct it will throw an error which we will catch in the catch block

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

export const getCurrentUser = async () => {
  try {
    const { databases, account } = await createSessionclient();

    const result = await account.get();

    const user = await databases.listDocuments(
      appwriteConfig.databaseId,
      appwriteConfig.usersCollectionId,
      [Query.equal("accountId", result.$id)],
    );

    console.log(user);

    if (user.total <= 0) return null;

    return parseStringify(user.documents[0]);
  } catch (error) {
    console.log(error);
  }
};

export const signOutUser = async () => {
  const { account } = await createSessionclient();

  try {
    await account.deleteSession("current");
    (await cookies()).delete("appwrite-session");
  } catch (error) {
    handleError(error, "Failed to sign out user");
  } finally {
    redirect("/sign-in");
  }
};

//To sign in user using otp
export const signInUser = async ({ email }: { email: string }) => {
  try {
    const existingUser = await getUserByEmail(email);

    if (existingUser) {
      const { accountId, tokenId } = await sendEmailOTP({ email });
      return parseStringify({ accountId, tokenId });
    }

    // If user does not exist
    return parseStringify({ accountId: null, tokenId: null, error: "User not found" });
  } catch (error) {
    handleError(error, "Failed to sign in user");
  }
};