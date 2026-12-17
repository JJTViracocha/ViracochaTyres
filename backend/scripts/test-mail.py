"""Sin red. Verifica MIME, TLS, reintentos y clasificación de fallos."""
import os
import runpy
import smtplib
import unittest
from pathlib import Path
from unittest.mock import patch

mail = runpy.run_path(str(Path(__file__).with_name('send-reset.py')))


@patch.dict(os.environ, SMTP_FROM="qa@example.org", SMTP_HOST="smtp.example.org",
            SMTP_USER="qa", SMTP_PASSWORD="test-only", SMTP_PORT="587")
class MailTest(unittest.TestCase):
    @patch("http.client.HTTPSConnection")
    @patch.dict(os.environ, BREVO_API_KEY="dummy")
    def test_api(self, https):
        client = https.return_value
        response = client.getresponse.return_value
        response.status = 200
        self.assertEqual(mail["brevo"](), 0)
        self.assertEqual(client.request.call_args.args[:2], ("GET", "/v3/account"))
        response.status = 201
        message = mail["template"]("qa@example.org", "https://example.org/recuperar#qa")
        self.assertEqual(mail["brevo"](message), 0)
        self.assertEqual(client.request.call_args.args[:2], ("POST", "/v3/smtp/email"))
        self.assertIn("recuperar#qa", client.request.call_args.args[2])
        response.status = 401
        self.assertEqual(mail["brevo"](message), 26)
        client.reset_mock()
        client.getresponse.side_effect = TimeoutError()
        self.assertEqual(mail["brevo"](message), 28)
        client.request.assert_called_once()

    def test_template(self):
        link = "https://example.org/recuperar#test"
        message = mail["template"]("dest@example.org", link)
        for part in ("plain", "html"):
            content = message.get_body((part,)).get_content()
            self.assertIn(link, content)
            self.assertNotIn(os.environ["SMTP_PASSWORD"], content)

    @patch("smtplib.SMTP_SSL")
    def test_verify(self, smtp):
        os.environ["SMTP_PORT"] = "465"
        self.assertEqual(mail["deliver"](), 0)
        smtp.return_value.login.assert_called_once()
        smtp.return_value.send_message.assert_not_called()

    @patch("time.sleep")
    @patch("smtplib.SMTP")
    def test_retry(self, smtp, sleep):
        client = smtp.return_value
        client.send_message.side_effect = [smtplib.SMTPDataError(451, b"busy"), None]
        self.assertEqual(mail["deliver"](object()), 0)
        self.assertEqual(client.starttls.call_count, 2)
        sleep.assert_called_once_with(1)
        client.send_message.side_effect = OSError()
        self.assertEqual(mail["deliver"](object()), 25)
        client.login.side_effect = smtplib.SMTPAuthenticationError(535, b"denied")
        self.assertEqual(mail["deliver"](), 21)
        self.assertEqual(client.send_message.call_count, 3)


if __name__ == "__main__":
    unittest.main()
