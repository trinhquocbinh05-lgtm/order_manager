import React, { useState, useEffect } from 'react';
import { Card, Typography, Button, Alert, message } from 'antd';
import { ArrowLeftOutlined, CameraOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';

const { Title, Text } = Typography;

const ScanAsset: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const returnTo = searchParams.get('returnTo');
    const [scanning, setScanning] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [scanner, setScanner] = useState<Html5Qrcode | null>(null);

    useEffect(() => {
        return () => {
            // Cleanup scanner on unmount
            if (scanner) {
                scanner.stop().catch(console.error);
            }
        };
    }, [scanner]);

    const startScanning = async () => {
        setError(null);
        setScanning(true);

        try {
            const html5QrCode = new Html5Qrcode('qr-reader');
            setScanner(html5QrCode);

            await html5QrCode.start(
                { facingMode: 'environment' },
                {
                    fps: 10,
                    qrbox: { width: 250, height: 250 },
                },
                (decodedText) => {
                    // Success callback
                    handleScanSuccess(decodedText, html5QrCode);
                },
                (errorMessage) => {
                    // Ignore scanning errors (no QR found yet)
                    console.log('Scanning...', errorMessage);
                }
            );
        } catch (err) {
            setScanning(false);
            if (err instanceof Error) {
                if (err.message.includes('Permission')) {
                    setError('Vui lòng cho phép truy cập camera để quét QR code');
                } else {
                    setError(`Không thể khởi động camera: ${err.message}`);
                }
            }
        }
    };

    const handleScanSuccess = async (decodedText: string, qrScanner: Html5Qrcode) => {
        // Stop scanning
        await qrScanner.stop();
        setScanning(false);

        message.success('Quét QR thành công!');

        // Check if it's a valid asset URL
        const assetMatch = decodedText.match(/\/maintenance\/asset\/([^\/]+)/);
        if (assetMatch) {
            const assetNumber = assetMatch[1];

            if (returnTo === 'create') {
                // Return to create form with asset number
                navigate(`/maintenance/create?asset=${assetNumber}`);
            } else {
                // Navigate to asset detail
                navigate(`/maintenance/assets?search=${assetNumber}`);
            }
        } else if (decodedText.startsWith('http')) {
            // It's a URL, navigate to it
            window.location.href = decodedText;
        } else {
            // Assume it's an asset number directly
            if (returnTo === 'create') {
                navigate(`/maintenance/create?asset=${decodedText}`);
            } else {
                navigate(`/maintenance/assets?search=${decodedText}`);
            }
        }
    };

    const stopScanning = async () => {
        if (scanner) {
            await scanner.stop();
            setScanner(null);
        }
        setScanning(false);
    };

    return (
        <div className="fade-in max-w-2xl mx-auto">
            <div className="flex items-center gap-4 mb-6">
                <Button
                    icon={<ArrowLeftOutlined />}
                    onClick={() => {
                        stopScanning();
                        navigate(-1);
                    }}
                >
                    Quay lại
                </Button>
                <div>
                    <Title level={3} className="!mb-1">Quét QR Code thiết bị</Title>
                    <Text type="secondary">Quét mã QR để truy cập thông tin thiết bị nhanh chóng</Text>
                </div>
            </div>

            <Card className="shadow-sm text-center card-hover">
                {error && (
                    <Alert
                        message="Lỗi"
                        description={error}
                        type="error"
                        showIcon
                        className="mb-4"
                        closable
                        onClose={() => setError(null)}
                    />
                )}

                {/* QR Scanner container */}
                <div className="relative mb-6">
                    <div
                        id="qr-reader"
                        className="mx-auto rounded-lg overflow-hidden"
                        style={{
                            width: '100%',
                            maxWidth: 400,
                            minHeight: scanning ? 300 : 0,
                        }}
                    />

                    {!scanning && (
                        <div className="py-12 bg-gray-100 rounded-lg">
                            <CameraOutlined className="text-6xl text-gray-400 mb-4" />
                            <br />
                            <Text type="secondary">
                                Nhấn nút bên dưới để bắt đầu quét
                            </Text>
                        </div>
                    )}
                </div>

                {/* Controls */}
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    {!scanning ? (
                        <Button
                            type="primary"
                            size="large"
                            icon={<CameraOutlined />}
                            onClick={startScanning}
                            className="bg-gradient-to-r from-blue-500 to-purple-600 border-0"
                        >
                            Bắt đầu quét
                        </Button>
                    ) : (
                        <Button
                            size="large"
                            icon={<ReloadOutlined />}
                            onClick={stopScanning}
                            danger
                        >
                            Dừng quét
                        </Button>
                    )}
                </div>

                {/* Instructions */}
                <div className="mt-8 text-left">
                    <Title level={5}>Hướng dẫn:</Title>
                    <ul className="text-gray-600 space-y-2">
                        <li>1. Nhấn "Bắt đầu quét" và cho phép truy cập camera</li>
                        <li>2. Hướng camera vào mã QR trên thiết bị</li>
                        <li>3. Giữ camera ổn định trong khung quét</li>
                        <li>4. Hệ thống sẽ tự động nhận diện và chuyển trang</li>
                    </ul>
                </div>

                {/* Demo note */}
                <Alert
                    message="Demo Mode"
                    description="Trong chế độ demo, bạn có thể quét bất kỳ QR code nào chứa mã thiết bị (VD: CNC-001) hoặc URL."
                    type="info"
                    showIcon
                    className="mt-6"
                />
            </Card>
        </div>
    );
};

export default ScanAsset;
