import { NativeEmailMethod } from '../../src/mail/mail.method.js';

const validMessage = {
  from: 'no-reply@citadel-placeholder.local',
  to: 'user@example.com',
  subject: 'Subject line',
  text: 'PLAIN_BODY_SECRET',
  html: '<p>HTML_BODY_SECRET</p>',
};

describe('NativeEmailMethod', () => {
  let sendMail: jest.Mock;
  let transporter: { sendMail: jest.Mock };

  beforeEach(() => {
    sendMail = jest.fn();
    transporter = { sendMail };
  });

  describe('when the send succeeds', () => {
    beforeEach(() => {
      sendMail.mockResolvedValue({ messageId: 'abc', accepted: ['user@example.com'], rejected: [] });
    });

    it('calls transporter.sendMail once with the message fields and resolves with the messageId', async () => {
      const method = new NativeEmailMethod(transporter as never);

      const result = await method.deliver({ ...validMessage });

      expect(sendMail).toHaveBeenCalledTimes(1);
      expect(sendMail).toHaveBeenCalledWith({
        from: 'no-reply@citadel-placeholder.local',
        to: 'user@example.com',
        subject: 'Subject line',
        text: 'PLAIN_BODY_SECRET',
        html: '<p>HTML_BODY_SECRET</p>',
      });
      expect(result).toEqual({ messageId: 'abc' });
    });
  });

  describe('when the recipient is rejected', () => {
    it('rejects with an error naming the rejected recipient in masked form', async () => {
      sendMail.mockResolvedValue({ accepted: [], rejected: ['user@example.com'] });
      const method = new NativeEmailMethod(transporter as never);

      const error = await method.deliver({ ...validMessage }).catch((err: Error) => err);

      expect((error as Error).message).toBe('mail: recipient rejected: u***@example.com');
      expect((error as Error).message).not.toContain('user@example.com');
    });

    it('masks every rejected recipient, preserving order', async () => {
      sendMail.mockResolvedValue({ accepted: [], rejected: ['a@x.com', 'b@y.com'] });
      const method = new NativeEmailMethod(transporter as never);

      await expect(method.deliver({ ...validMessage })).rejects.toThrow(
        'mail: recipient rejected: a***@x.com, b***@y.com',
      );
    });
  });

  describe('when sendMail rejects', () => {
    it('propagates the same error', async () => {
      const error = new Error('transport exploded');
      sendMail.mockRejectedValue(error);
      const method = new NativeEmailMethod(transporter as never);

      await expect(method.deliver({ ...validMessage })).rejects.toBe(error);
    });
  });

  describe('when built with a null transporter', () => {
    it('rejects with "mail: native method is not configured" without touching the transporter', async () => {
      const method = new NativeEmailMethod(null);

      await expect(method.deliver({ ...validMessage })).rejects.toThrow('mail: native method is not configured');
      expect(sendMail).not.toHaveBeenCalled();
    });
  });
});
