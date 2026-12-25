import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Handshake, X, RefreshCw, AlertCircle, Tag } from 'lucide-react';
import { offerApi, orderApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime } from '../utils/format';
import { StatusBadge } from '../components/StatusBadge';

export function BargainsPage() {
  const { session } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const isVendor = session?.role === 'VENDOR';
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const actionRef = useRef(false);

  const loadOffers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = isVendor ? await offerApi.getForVendor() : await offerApi.getMine();
      setOffers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Could not load offers.');
    } finally {
      setLoading(false);
    }
  }, [isVendor]);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  const decide = async (offer, decision) => {
    if (actionRef.current) return;
    actionRef.current = true;
    setBusyId(offer.offerId);
    try {
      await offerApi.decide(offer.offerId, decision);
      toast.success(decision === 'ACCEPTED' ? 'Offer accepted.' : 'Offer declined.');
      await loadOffers();
    } catch (err) {
      toast.error(err.message || 'Could not update this offer.');
    } finally {
      actionRef.current = false;
      setBusyId(null);
    }
  };

  const buyAtOfferPrice = async (offer) => {
    if (actionRef.current) return;
    actionRef.current = true;
    setBusyId(offer.offerId);
    try {
      const order = await orderApi.place([{
        productId: offer.productId,
        quantity: 1,
        offerId: offer.offerId,
      }]);
      toast.success('Order placed at your agreed price.');
      navigate(`/orders?highlight=${encodeURIComponent(order.orderId)}`);
    } catch (err) {
      toast.error(err.message || 'Could not complete this purchase.');
      await loadOffers();
    } finally {
      actionRef.current = false;
      setBusyId(null);
    }
  };

  const pendingCount = offers.filter((offer) => offer.status === 'PENDING').length;

  return (
    <>
      <div className="page-header">
        <div>
          <h2>{isVendor ? 'Customer offers' : 'My offers'}</h2>
          <p>{isVendor
            ? 'Review prices customers have offered for your products.'
            : 'Track your price offers and buy directly when a seller accepts.'}</p>
        </div>
        <button type="button" className="btn btn--glass" onClick={loadOffers} disabled={loading}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert--danger" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && (
        <div className="offer-summary glass-panel">
          <div className="offer-summary-icon"><Handshake size={20} /></div>
          <div>
            <div className="fw-600">{isVendor ? `${pendingCount} waiting for your response` : `${pendingCount} awaiting a response`}</div>
            <div className="small text-secondary">{offers.length} {offers.length === 1 ? 'offer' : 'offers'}</div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="glass-panel empty-state">
          <span className="spinner" style={{ width: 28, height: 28 }} />
        </div>
      ) : !error && offers.length === 0 ? (
        <div className="glass-panel empty-state">
          <Tag size={38} color="#4a7ab8" />
          <p className="fw-600">{isVendor ? 'No customer offers yet' : 'No offers yet'}</p>
          {!isVendor && <p className="small text-muted">Choose “Make an offer” on an item to start negotiating.</p>}
        </div>
      ) : (
        <section className="offer-list" aria-label={isVendor ? 'Customer offers' : 'Your offers'}>
          {offers.map((offer) => {
            const isBusy = busyId === offer.offerId;
            return (
              <article className="glass-panel offer-card" key={offer.offerId}>
                <div className="offer-card-heading">
                  <div>
                    <h3>{offer.productName}</h3>
                    <p className="small text-secondary">
                      {isVendor ? `Customer #${offer.buyerId}` : 'Your offer'} · {formatDateTime(offer.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={offer.status} showDot />
                </div>
                <div className="offer-values">
                  <div>
                    <span className="small text-secondary">Listed</span>
                    <strong className="mono">{formatCurrency(offer.listedPrice)}</strong>
                  </div>
                  <div className="offer-price">
                    <span className="small text-secondary">{isVendor ? 'Customer offered' : 'Your offer'}</span>
                    <strong className="mono">{formatCurrency(offer.offerPrice)}</strong>
                  </div>
                </div>

                {isVendor && offer.status === 'PENDING' && (
                  <div className="offer-actions">
                    <button
                      type="button"
                      className="btn btn--glass btn--sm"
                      onClick={() => decide(offer, 'DECLINED')}
                      disabled={isBusy}
                    >
                      <X size={15} /> Decline
                    </button>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => decide(offer, 'ACCEPTED')}
                      disabled={isBusy}
                    >
                      {isBusy ? <span className="spinner" aria-hidden="true" /> : <Check size={15} />}
                      Accept offer
                    </button>
                  </div>
                )}

                {!isVendor && offer.status === 'ACCEPTED' && (
                  <div className="offer-actions">
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => buyAtOfferPrice(offer)}
                      disabled={isBusy}
                    >
                      {isBusy ? <span className="spinner" aria-hidden="true" /> : <Check size={15} />}
                      Buy at agreed price
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}
    </>
  );
}
