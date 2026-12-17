"""Envío por stdin o comprobación SMTP sin destinatario. Nunca imprime el mensaje."""
import json
import http.client
import socket
import os
import smtplib
import ssl
import sys
import time
from email.message import EmailMessage
from html import escape


def template(email, link):
    message = EmailMessage()
    message["Subject"] = "Recuperar acceso a ViracochaTyres"
    message["From"] = os.environ["SMTP_FROM"]
    message["To"] = email
    message.set_content("Abra este enlace para cambiar su contraseña en los próximos 15 minutos. "
                        "Si no lo solicitó, ignore este correo.\n\n" + link)
    url = escape(link, quote=True)
    message.add_alternative(f"""<!doctype html><html lang="es"><body style="margin:0;background:#f5f5f5;padding:20px">
    <div style="max-width:520px;margin:auto;background:white;border-top:5px solid #941e32;padding:28px;
    font:16px/1.6 Arial,sans-serif;color:#262626">
    <strong style="color:#941e32">VIRACOCHA TYRES</strong>
    <h1 style="font-size:24px">Recupera el acceso a tu cuenta</h1>
    <p>Recibimos una solicitud para cambiar tu contraseña. El enlace funciona una sola vez y vence en 15 minutos.</p>
    <p style="margin:28px 0"><a href="{url}" style="background:#941e32;color:white;text-decoration:none;
    padding:14px 18px;border-radius:6px">Crear nueva contraseña</a></p>
    <p>Si el botón no funciona, copia esta dirección en tu navegador.</p>
    <p style="word-break:break-all;font-size:13px">{url}</p>
    <p style="color:#525252;border-top:1px solid #ddd;padding-top:16px">Si no hiciste esta solicitud,
    ignora el mensaje. No compartas el enlace con nadie.</p><p>ViracochaTyres · Bolivia · +591 77278566<br>viracochatyres@gmail.com<br>LA FUERZA DETRÁS DE CADA KILÓMETRO</p></div></body></html>""", subtype="html")
    return message


def deliver(message=None):
    context = ssl.create_default_context()
    port = int(os.environ["SMTP_PORT"])
    host = os.environ["SMTP_HOST"]
    for attempt in range(3):
        sending = False
        server = None
        try:
            if port == 465:
                server = smtplib.SMTP_SSL(host, port, timeout=6, context=context)
            else:
                server = smtplib.SMTP(host, port, timeout=6)
                server.starttls(context=context)
            server.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
            if message:
                sending = True
                server.send_message(message)
            return 0
        except smtplib.SMTPAuthenticationError:
            return 21
        except (ssl.SSLError, smtplib.SMTPNotSupportedError):
            return 22
        except smtplib.SMTPRecipientsRefused as exc:
            if not all(400 <= code < 500 for code, _ in exc.recipients.values()):
                return 23
        except smtplib.SMTPResponseException as exc:
            if not 400 <= exc.smtp_code < 500:
                return 23
        except socket.gaierror:
            return 25 if sending else 29
        except PermissionError:
            return 25 if sending else 30
        except OSError:
            # Tras DATA una desconexión deja entrega incierta. No duplicar el mensaje.
            if sending:
                return 25
        finally:
            if server is not None:
                server.close()
        if attempt < 2:
            time.sleep(2 ** attempt)
    return 24


def probe_message():
    message = EmailMessage()
    message["Subject"] = "ViracochaTyres | Prueba de entrega"
    message["From"] = os.environ["SMTP_FROM"]
    message["To"] = "viracochatyres@gmail.com"
    message.set_content("Prueba autorizada de correo de ViracochaTyres. No se ha cambiado ninguna contraseña.")
    return message


def brevo(message=None):
    connection = http.client.HTTPSConnection("api.brevo.com", timeout=12, context=ssl.create_default_context())
    headers = {"api-key": os.environ["BREVO_API_KEY"], "Content-Type": "application/json"}
    try:
        if message is None:
            connection.request("GET", "/v3/account", headers=headers)
        else:
            payload = {"sender": {"email": str(message["From"]), "name": "ViracochaTyres"},
                       "to": [{"email": str(message["To"])}], "subject": str(message["Subject"]),
                       "textContent": message.get_body(("plain",)).get_content()}
            html = message.get_body(("html",))
            if html:
                payload["htmlContent"] = html.get_content()
            connection.request("POST", "/v3/smtp/email", json.dumps(payload), headers)
        response = connection.getresponse()
        if response.status in (401, 403):
            return 26
        if response.status >= 500:
            return 28
        return 0 if response.status == (201 if message else 200) else 27
    except socket.gaierror:
        return 29
    except PermissionError:
        return 30
    except ssl.SSLError:
        return 22
    except (OSError, http.client.HTTPException):
        return 28
    finally:
        connection.close()


if __name__ == "__main__":
    try:
        check = sys.argv[1:] == ["--check"]
        data = {} if check else json.load(sys.stdin)
        message = None if check else (probe_message() if data.get("probe") else template(**data))
        transport = os.environ.get("MAIL_TRANSPORT") or "smtp"
        result = {"smtp": deliver, "brevo": brevo}[transport](message)
    except (KeyError, ValueError, TypeError):
        result = 20
    sys.exit(result)
