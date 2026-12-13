ALTER TABLE mall_product
    ADD COLUMN fulfillment_type VARCHAR(10) NOT NULL DEFAULT 'ONLINE' COMMENT '商城履约类型',
    ADD CONSTRAINT chk_mall_product_fulfillment CHECK (fulfillment_type IN ('ONLINE', 'OFFLINE'));

ALTER TABLE mall_payment
    ADD COLUMN fulfillment_type VARCHAR(10) NOT NULL DEFAULT 'ONLINE' COMMENT '商城履约类型',
    ADD CONSTRAINT chk_mall_payment_fulfillment CHECK (fulfillment_type IN ('ONLINE', 'OFFLINE')),
    MODIFY recipient_name VARCHAR(80) NULL COMMENT '收货人姓名',
    MODIFY recipient_phone VARCHAR(20) NULL COMMENT '收货手机号',
    MODIFY shipping_address VARCHAR(500) NULL COMMENT '收货地址';

ALTER TABLE mall_order
    ADD COLUMN fulfillment_type VARCHAR(10) NOT NULL DEFAULT 'ONLINE' COMMENT '商城履约类型',
    ADD CONSTRAINT chk_mall_order_fulfillment CHECK (fulfillment_type IN ('ONLINE', 'OFFLINE')),
    MODIFY recipient_name VARCHAR(80) NULL COMMENT '收货人姓名',
    MODIFY recipient_phone VARCHAR(20) NULL COMMENT '收货手机号',
    MODIFY shipping_address VARCHAR(500) NULL COMMENT '收货地址';
