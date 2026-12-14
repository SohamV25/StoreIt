"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { REGEXP_ONLY_DIGITS } from "input-otp";

import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot,
} from "@/components/ui/input-otp";
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { sendEmailOTP, verifyOTP } from "@/lib/actions/user.actions";

const OTP_LENGTH = 6;

type OTPModalProps = {
    email: string;
    tokenId: string;
};

const OTPModal = ({ email, tokenId }: OTPModalProps) => {
    const router = useRouter();
    const inputRef = useRef<HTMLInputElement>(null);

    const [isOpen, setIsOpen] = useState(true);
    const [password, setPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    //A code only works with its own token, so this is replaced every time we resend
    const [currentTokenId, setCurrentTokenId] = useState(tokenId);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsLoading(true);
        setMessage("");
        setErrorMessage("");

        try {
            const sessionId = await verifyOTP({ tokenId: currentTokenId, password });
            if(sessionId) router.push("/");
        } catch (err: unknown) {
            console.error("Error verifying OTP:", err);
            setPassword("");
            setErrorMessage("That code is wrong or has expired. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleResendOTP = async () => {
        setIsLoading(true);
        setMessage("");
        setErrorMessage("");

        try {
            const token = await sendEmailOTP({ email });
            setCurrentTokenId(token.tokenId);
            setPassword("");
            setMessage("We sent you a new code.");
        } catch (err: unknown) {
            console.error("Error resending OTP:", err);
            setErrorMessage("Could not send a new code. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
            <AlertDialogContent className="shad-alert-dialog" initialFocus={inputRef}>
                <AlertDialogHeader className="relative flex flex-col items-center!">
                    <AlertDialogTitle className="h2! text-center">
                        Enter your OTP
                    </AlertDialogTitle>
                    <button
                        type="button"
                        aria-label="Close"
                        onClick={() => setIsOpen(false)}
                        className="otp-close-button"
                    >
                        <Image src="/assets/icons/close-dark.svg" alt="" width={20} height={20} />
                    </button>
                    <AlertDialogDescription className="subtitle-2 text-center text-light-100">
                        We&apos;ve sent a code to{" "}
                        <span className="text-brand">{email}</span>
                    </AlertDialogDescription>
                </AlertDialogHeader>

                <form onSubmit={handleSubmit} className="flex flex-col gap-6">
                    <InputOTP
                        ref={inputRef}
                        maxLength={OTP_LENGTH}
                        pattern={REGEXP_ONLY_DIGITS}
                        value={password}
                        onChange={setPassword}
                        aria-label="One-time password"
                    >
                        <InputOTPGroup className="shad-otp">
                            {Array.from({ length: OTP_LENGTH }, (_, index) => (
                                <InputOTPSlot key={index} index={index} className="shad-otp-slot" />
                            ))}
                        </InputOTPGroup>
                    </InputOTP>

                    {errorMessage && (
                        <p role="alert" className="body-2 text-center text-error">{errorMessage}</p>
                    )}
                    {message && (
                        <p role="status" className="body-2 text-center text-light-100">{message}</p>
                    )}

                    <Button
                        type="submit"
                        className="shad-submit-btn"
                        disabled={isLoading || password.length < OTP_LENGTH}
                    >
                        Submit
                        {isLoading && (
                            <Image src="/assets/icons/loader.svg" alt="loading" width={24} height={24} className="ml-2 animate-spin" />
                        )}
                    </Button>

                    <div className="subtitle-2 text-center text-light-100">
                        Didn&apos;t get a code?{" "}
                        <button
                            type="button"
                            onClick={handleResendOTP}
                            disabled={isLoading}
                            className="cursor-pointer text-brand disabled:opacity-50"
                        >
                            Click to resend
                        </button>
                    </div>
                </form>
            </AlertDialogContent>
        </AlertDialog>
    );
};

export default OTPModal;
