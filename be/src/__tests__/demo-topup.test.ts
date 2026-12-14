import User from '../models/User.model';
import PaymentTransaction from '../models/PaymentTransaction.model';
import { PaymentService } from '../services/payment.service';
import { connectTestDb, disconnectTestDb, clearTestDb } from './helpers/db';

describe('PaymentService.demoTopup', () => {
  beforeAll(async () => { await connectTestDb(); });
  afterAll(async () => { await disconnectTestDb(); });
  beforeEach(async () => { await clearTestDb(); });

  const makeUser = () => User.create({
    email: 'demo@test.local', password: 'password123', role: 'farmer',
    firstName: 'Demo', lastName: 'User', fullName: 'Demo User',
  });

  it('cộng tiền ngay và ghi giao dịch completed', async () => {
    const user = await makeUser();
    const before = user.virtualBalance || 0;

    const result = await PaymentService.demoTopup(String(user._id), 5_000_000);
    expect(result.newBalance).toBe(before + 5_000_000);

    const fresh = await User.findById(user._id);
    expect(fresh?.virtualBalance).toBe(before + 5_000_000);

    const tx = await PaymentTransaction.findOne({ userId: user._id, type: 'topup' });
    expect(tx?.status).toBe('completed');
    expect(tx?.paymentMethod).toBe('demo');
    expect(tx?.balanceAfter).toBe(before + 5_000_000);
  });

  it('từ chối số tiền dưới mức tối thiểu', async () => {
    const user = await makeUser();
    await expect(PaymentService.demoTopup(String(user._id), 500)).rejects.toThrow();
  });

  it('báo lỗi khi người dùng không tồn tại', async () => {
    await expect(
      PaymentService.demoTopup('507f1f77bcf86cd799439011', 5000)
    ).rejects.toThrow();
  });
});
