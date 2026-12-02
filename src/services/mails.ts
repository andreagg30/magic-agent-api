import { transporter } from "../config/nodemailer.js";
import { getOtpMail } from "../mail-templates/otp.js";
import { getPasswordResetEmail } from "../mail-templates/resetPasswordOtp.js";
import { getProposalSelectedEmail } from "../mail-templates/proposalSelected.js";

const notificationEmail = "andreagg300320@gmail.com";

async function sendFormResponseNotification(responseId: string) {
  const url = `https://agil-travel.com/response/${encodeURIComponent(responseId)}`;
  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to: notificationEmail,
    subject: "Nueva respuesta de formulario",
    text: `Se recibió una nueva respuesta. Puedes consultarla aquí: ${url}`,
    html: `<p>Se recibió una nueva respuesta.</p><p><a href="${url}">Ver respuesta</a></p>`,
  });
}

async function sendReservationNotification(reservationId: string) {
  const url = `https://agil-travel.com/reservations/${encodeURIComponent(reservationId)}`;
  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to: notificationEmail,
    subject: "Seleccionaron una propuesta",
    text: `Un cliente seleccionó una propuesta. Puedes consultar la reservación aquí: ${url}`,
    html: `<p>Un cliente seleccionó una propuesta.</p><p><a href="${url}">Ver reservación</a></p>`,
  });
}

async function sendOtp({ otp, email }: { otp: string; email: string }) {
  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to: email,
    subject: "Tu código de verificación",
    html: getOtpMail(otp),
  });
}

async function sendResetPasswordOtp({ otp, email }: { otp: string; email: string }) {
  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to: email,
    subject: "Tu código de verificación para reestablecer contraseña",
    html: getPasswordResetEmail(otp),
  });
}


async function sendProposalSelected({ email, proposalId }: { email: string; proposalId: string }) {
  await transporter.sendMail({
    from: process.env.MAIL_FROM,
    to: email,
    subject: "¡Excelente elección! Hemos recibido tu confirmación",
    ...getProposalSelectedEmail(proposalId),
  });
}

export default {
    sendFormResponseNotification,
    sendReservationNotification,
    sendProposalSelected,
    sendOtp,
    sendResetPasswordOtp
}
