// Вымышленная база для демонстрации; данные не связаны с Почтой России.
const postDemoDatabase = {
  profile: {name:'Иванова Галина Николаевна', phone:'+7 900 123-45-67', email:'galina@example.com', address:'г. Москва, ул. Примерная, д. 1'},
  orders: [
    {tracking:'DEMO-001', date:'05.10.2026', description:'Посылка с книгами в Ярославль', status:'Доставлена', priceKop:72000},
    {tracking:'DEMO-004', date:'12.10.2026', description:'Подарочная посылка в Самару', status:'Доставлена', priceKop:89000},
    {tracking:'DEMO-005', date:'23.10.2026', description:'Посылка с одеждой в Пермь', status:'Доставлена', priceKop:54000},
    {tracking:'DEMO-006', date:'02.11.2026', description:'Документы в Нижний Новгород', status:'Доставлена', priceKop:24000},
    {tracking:'DEMO-002', date:'11.11.2026', description:'Посылка в Екатеринбург', status:'В пути', priceKop:78000},
    {tracking:'DEMO-003', date:'20.11.2026', description:'Бандероль в Воронеж', status:'Принято в отделении', priceKop:36000}
  ]
};
function loadPostDemo() {
  return {profile:{...postDemoDatabase.profile}, orders:postDemoDatabase.orders.map(order => ({...order}))};
}
