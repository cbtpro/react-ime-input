import { CheckCircleFilled, InfoCircleOutlined } from '@ant-design/icons'
import { Alert, Button, Card, Col, Divider, Form, Layout, Row, Space, Tag, Typography, message } from 'antd'
import { useState } from 'react'
import { IMEInput } from './components/IMEInput'
import { IMENumberInput } from './components/IMENumberInput'
import { IMETextArea } from './components/IMETextArea'

const { Title, Paragraph, Text } = Typography

type FormValues = { name?: string; quantity?: string; amount?: string; remark?: string; description?: string }

export default function App() {
  const [form] = Form.useForm<FormValues>()
  const [submitted, setSubmitted] = useState<FormValues | null>(null)
  const [debouncedRemark, setDebouncedRemark] = useState('')

  const submit = (values: FormValues) => {
    setSubmitted(values)
    message.success('表单提交成功')
  }

  return (
    <Layout className="page">
      <main className="content">
        <header className="hero">
          <Tag color="blue">React + Ant Design</Tag>
          <Title>IME 输入法安全表单</Title>
          <Paragraph>封装合成事件，避免拼音输入过程中提前触发校验、格式化或数值过滤。</Paragraph>
        </header>

        <Alert
          showIcon
          icon={<InfoCircleOutlined />}
          message="试试输入：中文姓名、全角数字「１２３．４５」或拼音组合字符。"
          description="组件会在 compositionend 后才提交最终值，因此受控表单不会打断输入法候选词。"
          type="info"
          className="tip"
        />

        <Card className="form-card" bordered={false}>
          <Form<FormValues> form={form} layout="vertical" requiredMark="optional" onFinish={submit}>
            <Row gutter={24}>
              <Col xs={24} md={12}>
                <Form.Item name="name" label="姓名" rules={[{ required: true, message: '请输入姓名' }]}>
                  <IMEInput placeholder="例如：张三" allowClear />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="quantity" label="数量" rules={[{ required: true, message: '请输入数量' }]}>
                  <IMENumberInput placeholder="例如：１２３ 或 123" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="amount" label="金额" rules={[{ required: true, message: '请输入金额' }]}>
                  <IMENumberInput precision={2} placeholder="例如：１２３．４５" prefix="¥" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item
                  name="remark"
                  label="备注"
                  rules={[
                    { required: true, message: '请输入备注' },
                    { max: 20, message: '备注不能超过 20 个字符' },
                  ]}
                >
                  <IMEInput
                    placeholder="请输入备注（提交时校验最多 20 个字符）"
                    showCount
                    debounce={500}
                    onDebouncedChange={setDebouncedRemark}
                  />
                </Form.Item>
              </Col>
              <Col span={24}>
                <Form.Item name="description" label="详细说明">
                  <IMETextArea
                    autoSize={{ minRows: 3, maxRows: 6 }}
                    placeholder="可连续使用拼音输入多段内容"
                    showCount
                    maxLength={200}
                  />
                </Form.Item>
              </Col>
            </Row>
            <Text type="secondary">去抖回调结果：{debouncedRemark || '（停止输入 500ms 后更新）'}</Text>
            <Divider />
            <Space>
              <Button type="primary" htmlType="submit">提交表单</Button>
              <Button onClick={() => { form.resetFields(); setSubmitted(null); setDebouncedRemark('') }}>重置</Button>
            </Space>
          </Form>

          {submitted && (
            <div className="result">
              <CheckCircleFilled />
              <div><Text strong>提交结果</Text><pre>{JSON.stringify(submitted, null, 2)}</pre></div>
            </div>
          )}
        </Card>
      </main>
    </Layout>
  )
}
